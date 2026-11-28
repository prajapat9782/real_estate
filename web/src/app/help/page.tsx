'use client';

import { ChevronDown, ChevronRight, Flag, MessageCircle, Phone } from 'lucide-react';
import { useState } from 'react';
import { cx } from '@/components/ui';
import { useAppData, useT } from '@/lib/app-data';

const FAQS: [string, string][] = [
  ['Do I pay any brokerage?', 'No brokerage on listings with the "No brokerage" badge. Broker listings show the brokerage amount up front.'],
  ["Why can't I see the owner's number?", 'To keep your number private and stop spam, our support team connects you with the owner.'],
  ['How do I book a visit?', 'Call or WhatsApp support from the property page. We fix a time with the owner and update it in My enquiries.'],
  ['How long does listing approval take?', 'Our team checks every new listing. You get a notification as soon as it is live.'],
];

export default function HelpPage() {
  const t = useT();
  const { support } = useAppData();
  const [open, setOpen] = useState(0);
  const wa = support ? `https://wa.me/${support.whatsapp}` : '#';
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-[28px] font-bold">{t('How can we help?')}</h1>
      <div className="grid grid-cols-2 gap-2.5">
        <a href={support ? `tel:${support.phone}` : '#'} className="flex flex-col gap-3 rounded-[20px] bg-midnight p-4 text-white hover:bg-black">
          <Phone size={21} aria-hidden />
          <span className="font-semibold">{t('Call support')}</span>
        </a>
        <a href={wa} target="_blank" rel="noreferrer" className="flex flex-col gap-3 rounded-[20px] border border-teal-ring bg-teal-tint p-4 hover:bg-[#dcefeb]">
          <MessageCircle size={21} className="text-teal" aria-hidden />
          <span className="font-semibold">{t('WhatsApp us')}</span>
        </a>
      </div>
      <section className="flex flex-col gap-2">
        <span className="section-label">{t('Common questions')}</span>
        {FAQS.map(([q, a], i) => (
          <div key={q} className="overflow-hidden rounded-2xl border border-line">
            <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-left text-sm font-semibold">
              {t(q)}
              <ChevronDown size={18} className={cx('shrink-0 text-muted transition-transform', open === i && 'rotate-180')} aria-hidden />
            </button>
            {open === i && <p className="px-4 pb-4 text-[13px] leading-relaxed text-muted">{t(a)}</p>}
          </div>
        ))}
      </section>
      <a
        href={support ? `${wa}?text=${encodeURIComponent('I want to report a listing. Listing number: ')}` : '#'}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-3 rounded-2xl bg-saffron-tint p-4 text-saffron-deep hover:bg-[#fdecb0]"
      >
        <Flag size={20} className="text-saffron-text" aria-hidden />
        <span className="flex-1 text-sm font-semibold">{t('Report a fake or wrong listing')}</span>
        <ChevronRight size={18} className="text-saffron-text" aria-hidden />
      </a>
    </div>
  );
}
