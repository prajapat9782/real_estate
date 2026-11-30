'use client';

import { Plus, SearchX, Send, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Chip, cx, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { cityName, demandText, timeAgo } from '@/lib/format';
import type { DemandItem } from '@/lib/types';

interface Insights {
  days: number;
  searches: number;
  emptySearches: number;
  zeroResults: { query: string; city: string | null; count: number; lastAt: string }[];
  topQueries: { query: string; count: number }[];
}
interface Keyword {
  id: string;
  keyword: string;
  kind: string;
  value: string;
}

/** kind → what the value means, shown as a hint and as the value picker */
const KINDS: Record<string, { label: string; values?: string[]; hint: string }> = {
  category: { label: 'Property type', values: ['pg', 'hostel', 'room', 'flat', 'house', 'plot', 'commercial'], hint: 'e.g. "kamra" → room' },
  listing: { label: 'Rent / buy', values: ['rent', 'sale'], hint: 'e.g. "kiraya" → rent' },
  gender: { label: 'Boys / girls', values: ['male', 'female'], hint: 'e.g. "ladko" → male' },
  food: { label: 'Food', values: ['true'], hint: 'e.g. "tiffin"' },
  furnishing: { label: 'Furnishing', values: ['fully', 'semi', 'unfurnished'], hint: '' },
  amenity: { label: 'Amenity', values: ['wifi', 'ac', 'cooler', 'geyser', 'parking', 'lift', 'cctv', 'laundry', 'ro_water', 'power_backup', 'attached_bathroom', 'study_table', 'gym', 'balcony', 'kitchen'], hint: '' },
  city: { label: 'City', values: ['kota', 'jaipur', 'sikar', 'ajmer', 'delhi'], hint: 'e.g. "dilli" → delhi' },
  flag: { label: 'Quick filter', values: ['noBrokerage', 'ownerOnly', 'verifiedOnly'], hint: '' },
  sort: { label: 'Sort', values: ['price_asc'], hint: 'e.g. "sasta"' },
  synonym: { label: 'Same as word', hint: 'Spelling or Hindi → word to search, e.g. "talwndi" → talwandi' },
  stop: { label: 'Ignore word', hint: 'Words like "wala", "chahiye"' },
};

function Stat({ n, label, tone }: { n: number | string; label: string; tone: string }) {
  return (
    <div className={cx('rounded-[18px] p-4', tone)}>
      <p className="font-display text-[28px] leading-none font-bold">{n}</p>
      <p className="mt-2 text-[13px] font-medium">{label}</p>
    </div>
  );
}

type AdminDemand = DemandItem & { area: string; sellersInArea: number; toldThisWeek: number };

/** Unmet demand by area, and a button to tell the sellers who work there. */
function DemandSection({ days }: { days: number }) {
  const [rows, setRows] = useState<AdminDemand[] | null>(null);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [running, setRunning] = useState('');
  const load = useCallback(() => {
    api<AdminDemand[]>(`/admin/demand?days=${days}`).then(setRows).catch(() => setRows([]));
  }, [days]);
  useEffect(load, [load]);

  const send = async (d: AdminDemand) => {
    setMsg((m) => ({ ...m, [d.key]: 'Sending…' }));
    try {
      const r = await api<{ sent: number; sellersInArea: number; alreadyTold: number }>('/admin/demand/send', { method: 'POST', body: { key: d.key } });
      setMsg((m) => ({ ...m, [d.key]: r.sellersInArea === 0 ? 'No sellers work in this area yet' : `Sent to ${r.sent}${r.alreadyTold ? ` · ${r.alreadyTold} already told this week` : ''}` }));
      load();
    } catch (e) {
      setMsg((m) => ({ ...m, [d.key]: (e as Error).message }));
    }
  };
  const runDaily = async () => {
    setRunning('Running…');
    const r = await api<{ sent: number; demands: number }>('/admin/demand/run', { method: 'POST' }).catch((e: Error) => ({ error: e.message }));
    setRunning('error' in r ? r.error : `Done: ${r.sent} sellers told about ${r.demands} demands`);
    load();
  };

  return (
    <section className="card flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">Demand by area</h2>
          <p className="text-[13px] text-muted">Searches that found nothing, plus saved alerts, grouped by area. Sellers who work there get one message a day at 10:00 automatically.</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <button onClick={() => void runDaily()} className="btn-outline min-h-10 px-3.5 text-[13px]">Run daily send now</button>
          {running && <span className="text-xs text-muted">{running}</span>}
        </div>
      </div>
      {!rows ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <p className="py-4 text-sm text-muted">No unmet demand in this period.</p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((d) => (
            <li key={d.key} className="flex flex-col gap-2 border-t border-hair py-3 first:border-0 sm:flex-row sm:items-center">
              <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold', d.liveListings === 0 ? 'bg-saffron-tint text-saffron-text' : 'bg-ok-tint text-ok-text')}>{d.people}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{demandText(d)} <span className="font-normal text-muted">in {d.area}</span></p>
                <p className="text-xs text-muted">
                  {d.searches} searches · {d.alerts} alerts · last {timeAgo(d.lastAt)} · {d.liveListings === 0 ? 'no matching listing' : `${d.liveListings} matching live now`}
                  {d.examples.length > 0 && <> · “{d.examples[0]}”</>}
                </p>
                {msg[d.key] && <p className="text-xs font-semibold text-teal-dark">{msg[d.key]}</p>}
              </div>
              <span className="flex items-center gap-1 text-xs text-muted"><Users size={14} aria-hidden /> {d.sellersInArea} sellers · {d.toldThisWeek} told</span>
              <button onClick={() => void send(d)} disabled={d.sellersInArea === 0} className="btn-primary min-h-10 px-3.5 text-[13px]"><Send size={14} aria-hidden /> Send to sellers</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminSearchPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Insights | null>(null);
  const [kind, setKind] = useState('category');
  const [words, setWords] = useState<Keyword[] | null>(null);
  const [form, setForm] = useState({ keyword: '', value: 'room' });
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    api<Insights>(`/admin/search/insights?days=${days}`).then(setData).catch((e: Error) => setError(e.message));
  }, [days]);
  const loadWords = useCallback(() => {
    api<Keyword[]>(`/admin/search/keywords?kind=${kind}`).then(setWords).catch(() => setWords([]));
  }, [kind]);
  useEffect(() => {
    setWords(null);
    setForm((f) => ({ ...f, value: KINDS[kind].values?.[0] ?? '' }));
    loadWords();
  }, [kind, loadWords]);

  const add = async (keyword = form.keyword, k = kind, value = form.value) => {
    setError('');
    try {
      await api('/admin/search/keywords', { method: 'POST', body: { keyword, kind: k, value } });
      setForm((f) => ({ ...f, keyword: '' }));
      if (k === kind) loadWords();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const remove = async (id: string) => {
    await api(`/admin/search/keywords/${id}`, { method: 'DELETE' });
    loadWords();
  };

  const emptyPct = data && data.searches ? Math.round((data.emptySearches / data.searches) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold">Search</h1>
          <p className="text-sm text-muted">What people look for, and what found nothing.</p>
        </div>
        <div className="flex gap-2">
          {[7, 30, 90].map((d) => <Chip key={d} dark selected={days === d} onClick={() => setDays(d)}>{d} days</Chip>)}
        </div>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {!data ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Stat n={data.searches} label="Searches" tone="bg-teal-tint text-teal-dark" />
            <Stat n={data.emptySearches} label="Found nothing" tone="bg-saffron-tint text-saffron-text" />
            <Stat n={`${emptyPct}%`} label="Empty rate" tone="bg-fill text-midnight" />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="card p-5">
              <h2 className="font-display text-lg font-bold">Searches that found nothing</h2>
              <p className="mb-3 text-[13px] text-muted">Demand without listings. Ask owners in these areas to list, or teach search a word below.</p>
              {data.zeroResults.length === 0 ? (
                <p className="flex items-center gap-2 py-6 text-sm text-muted"><SearchX size={18} aria-hidden /> None in this period.</p>
              ) : (
                <ul className="flex flex-col">
                  {data.zeroResults.map((z) => (
                    <li key={`${z.query}-${z.city}`} className="flex items-center gap-3 border-t border-hair py-2.5 text-sm first:border-0">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{z.query}</span>
                        <span className="block text-xs text-muted">{z.city ? cityName(z.city) : 'Any city'} · last {timeAgo(z.lastAt)}</span>
                      </span>
                      <span className="rounded-full bg-saffron-tint px-2.5 py-0.5 text-xs font-bold text-saffron-text">{z.count}×</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="card p-5">
              <h2 className="mb-3 font-display text-lg font-bold">Top searches</h2>
              {data.topQueries.length === 0 ? (
                <p className="text-sm text-muted">No typed searches yet.</p>
              ) : (
                <ol className="flex flex-col gap-2">
                  {data.topQueries.map((q, i) => (
                    <li key={q.query} className="flex items-center gap-3 text-sm">
                      <span className="w-5 text-right text-xs font-bold text-muted">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate">{q.query}</span>
                      <span className="text-xs font-semibold text-muted">{q.count}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </>
      )}

      <DemandSection days={days} />

      <section className="card flex flex-col gap-4 p-5">
        <div>
          <h2 className="font-display text-lg font-bold">Search words</h2>
          <p className="text-[13px] text-muted">Teach search what people type. Changes work within a few minutes.</p>
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 md:flex-wrap">
          {Object.entries(KINDS).map(([k, v]) => <span key={k} className="shrink-0"><Chip selected={kind === k} onClick={() => setKind(k)}>{v.label}</Chip></span>)}
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); if (form.keyword.trim()) void add(); }}
          className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-2xl bg-ground p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
        >
          <label className="sr-only" htmlFor="kw-word">Word people type</label>
          <input id="kw-word" className="input bg-white" placeholder="Word people type" value={form.keyword} onChange={(e) => setForm({ ...form, keyword: e.target.value })} maxLength={60} />
          {KINDS[kind].values ? (
            <select aria-label="Means" className="input bg-white" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })}>
              {KINDS[kind].values!.map((v) => <option key={v}>{v}</option>)}
            </select>
          ) : kind === 'stop' ? (
            <span className="hidden sm:block" />
          ) : (
            <input aria-label="Means" className="input bg-white" placeholder="Search this word instead" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} maxLength={60} />
          )}
          <button className="btn-primary min-h-[52px]" disabled={!form.keyword.trim()}><Plus size={17} aria-hidden /> Add</button>
          {KINDS[kind].hint && <p className="text-xs text-muted sm:col-span-3">{KINDS[kind].hint}</p>}
        </form>
        {!words ? (
          <Spinner />
        ) : (
          <div className="flex flex-wrap gap-2">
            {words.map((w) => (
              <span key={w.id} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line pl-3 text-[13px]">
                <b>{w.keyword}</b>
                {kind !== 'stop' && <span className="text-muted">→ {w.value}</span>}
                <button aria-label={`Delete ${w.keyword}`} onClick={() => void remove(w.id)} className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"><Trash2 size={14} /></button>
              </span>
            ))}
            {words.length === 0 && <p className="text-sm text-muted">No words of this kind yet.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
