'use client';

import { useT } from '@/lib/app-data';
import { ArrowRight, SlidersHorizontal, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { CATEGORY_LABEL, shortPrice } from '@/lib/format';
import { activeFilterCount, SEARCH_PARAMS } from '@/lib/search';
import type { Category, City } from '@/lib/types';
import { CheckTile, Chip, cx, Modal, Segmented, Switch } from './ui';

const TYPES: [Category, string][] = [
  ['pg', 'per bed'], ['hostel', 'per bed'], ['room', 'single room'], ['flat', '1–4 BHK'], ['house', 'independent'], ['plot', 'land'],
];
const BUDGETS: [string, string][] = [['5000', '₹5k'], ['10000', '₹10k'], ['15000', '₹15k'], ['', 'Any']];

function apiQuery(sp: URLSearchParams) {
  const q = new URLSearchParams();
  for (const k of SEARCH_PARAMS) {
    const v = sp.get(k);
    if (v) q.set(k, v);
  }
  return q;
}

/** The filter controls. `draft` is edited; the caller decides when to apply it. */
function FilterFields({ draft, set, cities }: { draft: URLSearchParams; set: (patch: Record<string, string | null>) => void; cities: City[] }) {
  const t = useT();
  const get = (k: string) => draft.get(k) ?? '';
  const cats = get('categories').split(',').filter(Boolean);
  const rent = get('listingType') !== 'sale';
  const city = cities.find((c) => c.slug === get('city'));
  const budget = get('maxPrice');
  const budgetIdx = Math.max(0, BUDGETS.findIndex(([v]) => v === budget));

  return (
    <div className="flex flex-col gap-6">
      <Segmented<string> label={t('Rent or buy')} options={[['rent', 'Rent'], ['sale', 'Buy']]} value={rent ? 'rent' : 'sale'} onChange={(v) => set({ listingType: v, maxPrice: null, foodIncluded: null, gender: null })} />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="f-city" className="label">{t('City')}</label>
          <select id="f-city" className="input" value={get('city')} onChange={(e) => set({ city: e.target.value || null, locality: null })}>
            <option value="">{t('All cities')}</option>
            {cities.map((c) => <option key={c.slug} value={c.slug}>{t(c.name)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="f-loc" className="label">{t('Locality')}</label>
          <select id="f-loc" className="input" value={get('locality')} disabled={!city} onChange={(e) => set({ locality: e.target.value || null })}>
            <option value="">{t('Any')}</option>
            {city?.localities.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
      </div>

      <fieldset>
        <legend className="label">{t('Property type')}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
          {TYPES.map(([id, sub]) => (
            <CheckTile
              key={id}
              label={t(CATEGORY_LABEL[id])}
              sub={t(sub)}
              selected={cats.includes(id)}
              onClick={() => set({ categories: (cats.includes(id) ? cats.filter((c) => c !== id) : [...cats, id]).join(',') || null })}
            />
          ))}
        </div>
      </fieldset>

      {rent && (
        <fieldset>
          <legend className="label">{t('Monthly budget')}</legend>
          <p className="mb-3 font-display text-xl font-bold">{budget ? t('Up to {price}', { price: `₹${Number(budget).toLocaleString('en-IN')}` }) : t('Any budget')}</p>
          <div aria-hidden className="relative mx-2.5 mb-4 h-1 rounded-full bg-line">
            <span className="absolute inset-y-0 left-0 rounded-full bg-teal" style={{ width: `${((budgetIdx + 1) / BUDGETS.length) * 100}%` }} />
            <span className="absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-teal shadow-[0_2px_8px_rgba(15,118,110,0.4)]" style={{ left: `${((budgetIdx + 1) / BUDGETS.length) * 100}%` }} />
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {BUDGETS.map(([v, l]) => (
              <Chip key={l} dark selected={budget === v} onClick={() => set({ maxPrice: v || null })}>{t(l)}</Chip>
            ))}
          </div>
        </fieldset>
      )}

      {rent && (
        <div>
          <span className="label">{t('For')}</span>
          <Segmented<string> label={t('For')} options={[['', 'Anyone'], ['male', 'Boys'], ['female', 'Girls']]} value={get('gender')} onChange={(v) => set({ gender: v || null })} />
        </div>
      )}

      <div className="rounded-2xl border border-line px-3.5">
        {rent && <Switch label={t('Food included')} hint={t('Breakfast and dinner')} checked={get('foodIncluded') === 'true'} onChange={(v) => set({ foodIncluded: v ? 'true' : null })} />}
        <Switch label={t('No brokerage')} hint={t('Direct and PG owner listings only')} checked={get('noBrokerage') === 'true'} onChange={(v) => set({ noBrokerage: v ? 'true' : null })} />
        <Switch label={t('Verified only')} hint={t('Sellers checked by our team')} last checked={get('verifiedOnly') === 'true'} onChange={(v) => set({ verifiedOnly: v ? 'true' : null })} />
      </div>
    </div>
  );
}

function useCount(draft: URLSearchParams) {
  const [count, setCount] = useState<number | null>(null);
  const key = apiQuery(draft).toString();
  useEffect(() => {
    const t = setTimeout(() => {
      const q = new URLSearchParams(key);
      q.set('limit', '1');
      q.set('exact', 'true'); // live count: no relaxing, not logged
      q.delete('page');
      api<{ total: number }>(`/properties?${q}`).then((r) => setCount(r.total)).catch(() => setCount(null));
    }, 250);
    return () => clearTimeout(t);
  }, [key]);
  return count;
}

/** Desktop: sticky sidebar that applies at once. Phone: "Filters" button that opens a sheet with a live count. */
export function Filters({ cities }: { cities: City[] }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => new URLSearchParams(sp.toString()));
  const count = useCount(draft);

  useEffect(() => setDraft(new URLSearchParams(sp.toString())), [sp]);

  const patch = (base: URLSearchParams, p: Record<string, string | null>) => {
    const next = new URLSearchParams(base.toString());
    for (const [k, v] of Object.entries(p)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    next.delete('page');
    return next;
  };
  const apply = (q: URLSearchParams) => router.push(`${pathname}?${q.toString()}`, { scroll: false });
  const clear = () => {
    const keep = new URLSearchParams();
    for (const k of ['listingType', 'city']) if (sp.get(k)) keep.set(k, sp.get(k)!);
    return keep;
  };
  const n = activeFilterCount(sp);

  return (
    <>
      <aside className="sticky top-24 hidden self-start rounded-[20px] border border-line p-5 lg:block">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="font-display text-xl font-bold">{t('Filters')}</h2>
          {n > 0 && <button onClick={() => apply(clear())} className="text-sm font-semibold text-teal-dark underline">{t('Clear all')}</button>}
        </div>
        <FilterFields draft={sp as unknown as URLSearchParams} set={(p) => apply(patch(new URLSearchParams(sp.toString()), p))} cities={cities} />
      </aside>

      <button onClick={() => setOpen(true)} className="btn min-h-10 rounded-full bg-midnight px-4 text-sm text-white lg:hidden">
        <SlidersHorizontal size={16} aria-hidden /> {t('Filters')}{n > 0 ? ` · ${n}` : ''}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy="filters-title" wide>
        <div className="flex max-h-[88vh] flex-col">
          <div className="px-5 pt-3 pb-3 sm:pt-6">
            <h2 id="filters-title" className="font-display text-2xl font-bold">{t('Filters')}</h2>
            <p className="text-[13px] font-semibold text-teal-dark">{count === null ? t('Counting…') : t('{n} places match', { n: count })}</p>
          </div>
          <div className="flex-1 overflow-y-auto px-5 pb-4">
            <FilterFields draft={draft} set={(p) => setDraft(patch(draft, p))} cities={cities} />
          </div>
          <div className="flex items-center gap-2 border-t border-hair px-5 py-3">
            <button onClick={() => setDraft(clear())} className="btn-quiet text-midnight underline">{t('Clear all')}</button>
            <button
              className="btn-primary min-h-[52px] flex-1"
              onClick={() => {
                apply(draft);
                setOpen(false);
              }}
            >
              {count === null ? t('Show places') : t('Show {n} places', { n: count })} <ArrowRight size={18} aria-hidden />
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

/** Removable chips for the filters that are on, plus a sort picker. */
export function ActiveChips() {
  const tr = useT();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const remove = (keys: string[]) => {
    const next = new URLSearchParams(sp.toString());
    keys.forEach((k) => next.delete(k));
    next.delete('page');
    if (keys.includes('lat') && next.get('sort') === 'distance') next.delete('sort');
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const chips: [string, string[]][] = [];
  const t = tr;
  const cats = sp.get('categories');
  if (cats) chips.push([cats.split(',').map((c) => t(CATEGORY_LABEL[c as Category] ?? c)).join(', '), ['categories']]);
  if (sp.get('maxPrice')) chips.push([t('Under {price}', { price: shortPrice(Number(sp.get('maxPrice'))) }), ['maxPrice']]);
  if (sp.get('gender')) chips.push([t(sp.get('gender') === 'male' ? 'Boys' : 'Girls'), ['gender']]);
  if (sp.get('lat')) chips.push([t('Near {place}', { place: sp.get('near') ?? t('you') }), ['lat', 'lng', 'radiusKm', 'near']]);
  if (sp.get('foodIncluded')) chips.push([t('Food'), ['foodIncluded']]);
  if (sp.get('noBrokerage')) chips.push([t('No brokerage'), ['noBrokerage']]);
  if (sp.get('verifiedOnly')) chips.push([t('Verified'), ['verifiedOnly']]);
  if (sp.get('q')) chips.push([`“${sp.get('q')}”`, ['q']]);
  if (chips.length === 0) return null;
  return (
    <>
      {chips.map(([label, keys]) => (
        <button key={label} onClick={() => remove(keys)} className={cx('inline-flex min-h-10 items-center gap-1.5 rounded-full bg-teal-tint px-3.5 text-[13px] font-semibold text-teal-dark hover:bg-[#dcefeb]')} aria-label={t('Remove filter {name}', { name: label })}>
          {label} <X size={14} aria-hidden />
        </button>
      ))}
    </>
  );
}
