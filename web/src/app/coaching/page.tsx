'use client';

import { CheckCircle2, LocateFixed, MapPin } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { InfoBox, OptionTile } from '@/components/ui';
import { toQuery } from '@/lib/api';
import { useAppData, useT } from '@/lib/app-data';

/** Save where you study or work, so cards and search can show distances. Coordinates can come from the browser or be pasted from a map app. */
export default function CoachingPage() {
  const t = useT();
  const router = useRouter();
  const { coaching, setCoaching, city } = useAppData();
  const [name, setName] = useState(coaching?.name ?? '');
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(coaching ? { lat: coaching.lat, lng: coaching.lng } : null);
  const [manual, setManual] = useState('');
  const [error, setError] = useState('');

  const useCurrent = () => {
    setError('');
    if (!navigator.geolocation) return setError(t('Location is not available in this browser.'));
    navigator.geolocation.getCurrentPosition(
      (pos) => setPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setError(t('Allow location access in your browser to use this.')),
    );
  };
  const parseManual = (v: string) => {
    setManual(v);
    const m = v.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    if (m) setPoint({ lat: Number(m[1]), lng: Number(m[2]) });
  };

  const save = () => {
    if (!point) return;
    const label = name.trim() || t('your coaching');
    setCoaching({ name: label, ...point });
    router.push(`/search${toQuery({ listingType: 'rent', city, lat: point.lat, lng: point.lng, radiusKm: 5, sort: 'distance', near: label })}`);
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div>
        <h1 className="font-display text-[26px] leading-tight font-bold">{t('Where do you study or work?')}</h1>
        <p className="mt-1 text-sm text-muted">{t('We will show how far every room is from here.')}</p>
      </div>
      <div>
        <label htmlFor="c-name" className="label">{t('Name')}</label>
        <input id="c-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('e.g. my coaching, Talwandi')} />
      </div>
      <div className="flex flex-col gap-2">
        <span className="label">{t('Location')}</span>
        <OptionTile
          action
          title={t('Use my current location')}
          subtitle={t('If you are there right now')}
          selected={false}
          onClick={useCurrent}
          leading={<span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal text-white"><LocateFixed size={19} aria-hidden /></span>}
        />
        <div className="flex items-center gap-3 rounded-2xl border border-line-2 px-3.5 py-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-saffron text-midnight"><MapPin size={19} aria-hidden /></span>
          <div className="flex-1">
            <label htmlFor="c-coords" className="text-[15px] font-semibold">{t('Paste from a map')}</label>
            <input id="c-coords" value={manual} onChange={(e) => parseManual(e.target.value)} placeholder="25.1405, 75.8427" className="w-full bg-transparent text-[13px] text-muted outline-none" />
          </div>
        </div>
        <p className="text-xs text-muted">{t('Tip: in Google Maps, long-press the building and copy the two numbers shown.')}</p>
      </div>
      {point && <InfoBox icon={CheckCircle2}>{t('Location set ({lat}, {lng}). You can change it any time.', { lat: point.lat.toFixed(4), lng: point.lng.toFixed(4) })}</InfoBox>}
      {error && <p className="text-sm text-danger">{error}</p>}
      <button className="btn-primary min-h-[52px]" disabled={!point} onClick={save}>{t('Show rooms near here')}</button>
      {coaching && (
        <button
          className="btn-quiet text-danger"
          onClick={() => {
            setCoaching(null);
            router.push('/');
          }}
        >
          {t('Remove saved place')}
        </button>
      )}
    </div>
  );
}
