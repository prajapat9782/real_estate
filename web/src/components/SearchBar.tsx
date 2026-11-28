'use client';

import { useT } from '@/lib/app-data';
import { ChevronDown, Search } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Modal, OptionTile } from './ui';

export function SearchBox() {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get('q') ?? '');
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const next = new URLSearchParams(sp.toString());
        if (q.trim()) next.set('q', q.trim());
        else next.delete('q');
        next.delete('page');
        router.push(`${pathname}?${next.toString()}`);
      }}
      className="flex items-center gap-2 rounded-[14px] bg-fill py-1.5 pr-1.5 pl-4"
    >
      <Search size={19} className="shrink-0 text-muted" aria-hidden />
      <label htmlFor="search-q" className="sr-only">{t('Search')}</label>
      <input id="search-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Locality, landmark or coaching')} className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-muted" />
      <button className="btn-primary min-h-10 px-4">{t('Search')}</button>
    </form>
  );
}

export function SortMenu({ hasLocation }: { hasLocation: boolean }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const options: [string, string][] = [
    ['newest', 'Newest first'],
    ['price_asc', 'Price: low to high'],
    ['price_desc', 'Price: high to low'],
    ...(hasLocation ? ([['distance', 'Nearest first']] as [string, string][]) : []),
  ];
  const current = sp.get('sort') ?? 'newest';
  const label = options.find(([v]) => v === current)?.[1] ?? 'Newest first';
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold hover:bg-ground">
        {t(label)} <ChevronDown size={16} aria-hidden />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy="sort-title">
        <div className="flex flex-col gap-2 p-5 pt-4 sm:p-6">
          <h2 id="sort-title" className="mb-2 font-display text-[22px] font-bold">{t('Sort by')}</h2>
          {options.map(([v, l]) => (
            <OptionTile
              key={v}
              title={t(l)}
              selected={current === v}
              onClick={() => {
                const next = new URLSearchParams(sp.toString());
                next.set('sort', v);
                next.delete('page');
                router.push(`${pathname}?${next.toString()}`, { scroll: false });
                setOpen(false);
              }}
            />
          ))}
        </div>
      </Modal>
    </>
  );
}
