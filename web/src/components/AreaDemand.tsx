'use client';

import { ArrowRight, MapPinned, Pencil, Users } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAppData, useT } from '@/lib/app-data';
import { cityName, demandPrefill, demandText, timeAgo } from '@/lib/format';
import type { DemandItem, SellerAreaItem } from '@/lib/types';
import { Chip, cx, Modal } from './ui';

/** Pick the cities / localities a seller works in. */
function AreasDialog({ open, onClose, value, onSaved }: { open: boolean; onClose: () => void; value: SellerAreaItem[]; onSaved: (a: SellerAreaItem[]) => void }) {
  const t = useT();
  const { cities } = useAppData();
  const [sel, setSel] = useState<SellerAreaItem[]>(value);
  const [city, setCity] = useState(value[0]?.city ?? 'kota');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setSel(value);
  }, [open, value]);

  const has = (c: string, l: string) => sel.some((a) => a.city === c && a.locality.toLowerCase() === l.toLowerCase());
  const toggle = (c: string, l: string) =>
    setSel((cur) => {
      if (has(c, l)) return cur.filter((a) => !(a.city === c && a.locality.toLowerCase() === l.toLowerCase()));
      // Whole city replaces single localities of that city, and the other way round
      const rest = l === '' ? cur.filter((a) => a.city !== c) : cur.filter((a) => !(a.city === c && a.locality === ''));
      return [...rest, { city: c, locality: l }];
    });
  const save = async () => {
    setBusy(true);
    try {
      onSaved(await api<SellerAreaItem[]>('/seller/areas', { method: 'PUT', body: { areas: sel } }));
      onClose();
    } finally {
      setBusy(false);
    }
  };
  const info = cities.find((c) => c.slug === city);
  const count = (c: string) => sel.filter((a) => a.city === c).length;

  return (
    <Modal open={open} onClose={onClose} labelledBy="areas-title" wide>
      <div className="flex flex-col gap-4 p-5 pt-4 sm:p-6">
        <div>
          <h2 id="areas-title" className="font-display text-[22px] font-bold">{t('Where do you work?')}</h2>
          <p className="text-sm text-muted">{t('We tell you when people search for a place in these areas and find nothing.')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {cities.map((c) => (
            <Chip key={c.slug} dark selected={city === c.slug} onClick={() => setCity(c.slug)}>
              {t(c.name)}{count(c.slug) ? ` · ${count(c.slug)}` : ''}
            </Chip>
          ))}
        </div>
        {info && (
          <div className="flex flex-col gap-2.5 rounded-2xl bg-ground p-3.5">
            <button
              type="button"
              aria-pressed={has(city, '')}
              onClick={() => toggle(city, '')}
              className={cx('flex min-h-12 items-center gap-3 rounded-xl border px-3.5 text-left text-sm font-semibold', has(city, '') ? 'border-teal bg-teal-tint text-teal-dark' : 'border-line-2 bg-white')}
            >
              <MapPinned size={18} aria-hidden /> {t('All of {city}', { city: t(info.name) })}
            </button>
            <p className="section-label mt-1">{t('Or pick areas')}</p>
            <div className="flex flex-wrap gap-2">
              {info.localities.map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={has(city, l)}
                  onClick={() => toggle(city, l)}
                  className={cx('min-h-10 rounded-full border px-3.5 text-[13px] font-semibold', has(city, l) ? 'border-teal bg-teal-tint text-teal-dark' : 'border-line-2 bg-white')}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        )}
        <button className="btn-primary min-h-[52px]" disabled={busy} onClick={() => void save()}>
          {t(busy ? 'Saving…' : 'Save areas')} {sel.length > 0 && `· ${sel.length}`}
        </button>
      </div>
    </Modal>
  );
}

/** Seller dashboard card: my areas + "N people are looking for X here". */
export function AreaDemand() {
  const t = useT();
  const [areas, setAreas] = useState<SellerAreaItem[] | null>(null);
  const [items, setItems] = useState<DemandItem[]>([]);
  const [edit, setEdit] = useState(false);
  const [all, setAll] = useState(false);

  const load = useCallback(() => {
    api<{ areas: SellerAreaItem[]; items: DemandItem[] }>('/seller/demand')
      .then((r) => { setAreas(r.areas); setItems(r.items); })
      .catch(() => setAreas([]));
  }, []);
  useEffect(load, [load]);
  if (!areas) return null;

  const areaLabel = (a: SellerAreaItem) => (a.locality ? `${a.locality}, ${cityName(a.city, t)}` : t('All of {city}', { city: cityName(a.city, t) }));
  const shown = all ? items : items.slice(0, 3);

  return (
    <section className="flex flex-col gap-3 rounded-[20px] border border-line p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-saffron text-midnight"><Users size={20} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold">{t('Demand in your area')}</h2>
          <p className="text-[13px] text-muted">
            {areas.length ? areas.map(areaLabel).join(' · ') : t('Choose your areas to hear when people are looking there.')}
          </p>
        </div>
        <button onClick={() => setEdit(true)} className="btn-outline min-h-10 shrink-0 px-3 text-[13px]">
          <Pencil size={14} aria-hidden /> {t(areas.length ? 'Edit' : 'Choose areas')}
        </button>
      </div>

      {areas.length > 0 && items.length === 0 && (
        <p className="rounded-xl bg-ground p-3 text-[13px] text-muted">{t('No unmet demand right now. We will tell you as soon as people search here and find nothing.')}</p>
      )}
      {shown.map((d) => (
        <div key={d.key} className="flex flex-col gap-3 rounded-2xl bg-saffron-soft p-3.5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              {t(d.people === 1 ? '{n} person looking' : '{n} people looking', { n: d.people })} · <span className="text-saffron-text">{d.locality || cityName(d.city, t)}</span>
            </p>
            <p className="text-[13px] text-ink-2">{demandText(d, t)}</p>
            <p className="text-xs text-muted">{t('No listing yet')} · {timeAgo(d.lastAt, t)}</p>
          </div>
          <Link href={demandPrefill(d)} className="btn-primary min-h-10 shrink-0 px-4 text-sm">
            {t('List now')} <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      ))}
      {items.length > 3 && (
        <button onClick={() => setAll(!all)} className="btn-quiet self-start text-[13px]">{t(all ? 'Show less' : 'See all {n}', { n: items.length })}</button>
      )}
      <p className="text-xs text-muted">{t('Buyer names and numbers are never shared. Our team connects them with you.')}</p>
      <AreasDialog open={edit} onClose={() => setEdit(false)} value={areas} onSaved={() => load()} />
    </section>
  );
}
