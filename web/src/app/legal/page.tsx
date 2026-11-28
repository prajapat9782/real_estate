'use client';

import { useT } from '@/lib/app-data';
import { useState } from 'react';
import { Segmented } from '@/components/ui';

// Placeholders: replace with your lawyer-approved text before launch.
const DOCS: Record<'terms' | 'privacy', [string, string][]> = {
  terms: [
    ['Who can use the app', '[YOUR TERMS: age, account rules]'],
    ['Listings', '[YOUR TERMS: what sellers must provide, approval, removal]'],
    ['Payments and deposits', '[YOUR TERMS: the app does not collect rent or deposits]'],
    ['Ending your account', '[YOUR TERMS: how accounts are closed]'],
  ],
  privacy: [
    ['What we collect', '[YOUR POLICY: phone number, name, saved places, listings]'],
    ['Who sees your number', '[YOUR POLICY: only our support team, never owners or brokers]'],
    ['Location', '[YOUR POLICY: used in your browser or phone to sort by distance]'],
    ['Delete your data', '[YOUR POLICY: Profile → Delete account removes everything]'],
  ],
};

export default function LegalPage() {
  const t = useT();
  const [tab, setTab] = useState<'terms' | 'privacy'>('privacy');
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <h1 className="font-display text-[28px] font-bold">{t('Terms & privacy')}</h1>
      <Segmented<'terms' | 'privacy'> label={t('Document')} options={[['terms', 'Terms of use'], ['privacy', 'Privacy policy']]} value={tab} onChange={setTab} />
      <p className="text-xs text-muted">{t('Last updated: [DATE]')}</p>
      <ol className="flex flex-col gap-4">
        {DOCS[tab].map(([h, b], i) => (
          <li key={h} className="flex gap-3">
            <span className="flex size-[26px] shrink-0 items-center justify-center rounded-lg bg-teal-tint font-display text-[13px] font-bold text-teal-dark">{i + 1}</span>
            <span className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold">{t(h)}</span>
              <span className="text-[13px] leading-relaxed text-muted">{t(b)}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
