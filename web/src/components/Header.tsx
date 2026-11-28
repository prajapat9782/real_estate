'use client';

import { Bell, Heart, HomeIcon, Search, Shield, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppData, useT } from '@/lib/app-data';
import { useAuth } from '@/lib/auth';
import { initials } from '@/lib/format';
import { cx, Logo } from './ui';

const AUTH_PAGES = ['/login'];

export function Header() {
  const t = useT();
  const { user, loading } = useAuth();
  const { unread } = useAppData();
  const pathname = usePathname();
  if (AUTH_PAGES.includes(pathname)) return null;
  const isStaff = user?.roles.includes('admin') || user?.roles.includes('support');

  const link = (href: string, label: string, match = href) => (
    <Link
      href={href}
      className={cx('rounded-lg px-3 py-2 text-sm font-semibold transition', pathname.startsWith(match) && match !== '/' ? 'bg-teal-tint text-teal-dark' : 'text-muted hover:text-midnight')}
    >
      {t(label)}
    </Link>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Logo size={34} />
        <nav aria-label={t('Main')} className="ml-4 hidden items-center gap-1 md:flex">
          {link('/search?listingType=rent', 'Rent', '/search-rent')}
          {link('/search?listingType=rent&categories=pg,hostel', 'PG / Hostel', '/search-pg')}
          {link('/search?listingType=sale', 'Buy', '/search-buy')}
          {user && link('/saved', 'Saved')}
          {user && link('/seller', 'My listings')}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {loading ? null : user ? (
            <>
              {isStaff && (
                <Link href="/admin" className="hidden items-center gap-1.5 rounded-lg bg-midnight px-3 py-2 text-sm font-semibold text-white md:flex">
                  <Shield size={15} aria-hidden /> {t('Admin')}
                </Link>
              )}
              <Link href="/notifications" aria-label={unread ? t('Notifications, {n} new', { n: unread }) : t('Notifications')} className="relative flex size-11 items-center justify-center rounded-full border border-line hover:bg-ground">
                <Bell size={19} aria-hidden />
                {unread > 0 && <span className="absolute top-2.5 right-2.5 size-2.5 rounded-full border-2 border-white bg-saffron" />}
              </Link>
              <Link href="/profile" aria-label={t('Profile')} className="flex size-11 items-center justify-center rounded-full bg-teal font-display text-sm font-bold text-white">
                {initials(user.name, user.phone)}
              </Link>
            </>
          ) : (
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="btn-primary min-h-10 px-5">
              {t('Log in')}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

/** App-style bottom tabs on phones (same four tabs as the mobile app). */
export function MobileTabs() {
  const t = useT();
  const pathname = usePathname();
  const { unread } = useAppData();
  if (AUTH_PAGES.includes(pathname) || pathname.startsWith('/admin') || pathname.startsWith('/seller/')) return null;
  const tabs = [
    { href: '/', label: 'Search', icon: Search, on: pathname === '/' || pathname.startsWith('/search') },
    { href: '/saved', label: 'Saved', icon: Heart, on: pathname.startsWith('/saved') },
    { href: '/seller', label: 'My listings', icon: HomeIcon, on: pathname === '/seller' },
    { href: '/profile', label: 'Profile', icon: User, on: pathname.startsWith('/profile') },
  ];
  return (
    <nav aria-label={t('Tabs')} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white px-2 pt-2 pb-[max(env(safe-area-inset-bottom),12px)] md:hidden">
      {tabs.map((tab) => (
        <Link key={tab.href} href={tab.href} aria-current={tab.on ? 'page' : undefined} className={cx('flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', tab.on ? 'text-teal' : 'text-muted')}>
          <span className={cx('relative flex h-[30px] w-14 items-center justify-center rounded-full', tab.on && 'bg-teal-tint')}>
            <tab.icon size={21} aria-hidden fill={tab.on && tab.icon === Heart ? 'currentColor' : 'none'} />
            {tab.href === '/profile' && unread > 0 && <span className="absolute top-0.5 right-3 size-2 rounded-full bg-saffron" />}
          </span>
          {t(tab.label)}
        </Link>
      ))}
    </nav>
  );
}
