'use client';

import { Heart, MapPin, MessageCircle, Phone, Share2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAppData, useT } from '@/lib/app-data';
import { useAuth } from '@/lib/auth';
import { distanceKm, formatKm, formatPrice, priceSuffix } from '@/lib/format';
import type { Property } from '@/lib/types';
import { ContactDialog } from './dialogs';
import { Pill } from './ui';

/** Records the view (from the browser, once per open) and shows distance from the saved coaching. */
export function ViewTracker({ p }: { p: Property }) {
  const { coaching, t } = useAppData();
  useEffect(() => {
    void api(`/properties/${p.id}/view`, { method: 'POST' }).catch(() => {});
  }, [p.id]);
  if (!coaching) return null;
  return (
    <Pill tone="saffron" icon={MapPin}>
      {t('{km} from {place}', { km: formatKm(distanceKm(coaching.lat, coaching.lng, p.lat, p.lng), t), place: coaching.name })}
    </Pill>
  );
}

/** Price card with Call support (main action), WhatsApp, save and share. Sticky bar on phones. */
export function PropertyActions({ p }: { p: Property }) {
  const t = useT();
  const { user } = useAuth();
  const router = useRouter();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [contact, setContact] = useState(false);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    if (!user) return;
    api<{ isSaved?: boolean }>(`/properties/${p.id}`)
      .then((r) => setSaved(!!r.isSaved))
      .catch(() => {});
  }, [user, p.id]);

  const needLogin = () => router.push(`/login?next=/property/${p.id}`);
  const toggleSave = async () => {
    if (!user) return needLogin();
    const was = !!saved;
    setSaved(!was);
    try {
      await api(`/saved/${p.id}`, { method: was ? 'DELETE' : 'PUT' });
    } catch {
      setSaved(was);
    }
  };
  const openContact = () => (user ? setContact(true) : needLogin());
  const share = async () => {
    const data = { title: p.title, text: `${p.title}, ${p.locality} (#${p.listingNo})`, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(data.url);
        setShared(true);
        setTimeout(() => setShared(false), 2000);
      }
    } catch {
      /* cancelled */
    }
  };

  const price = (
    <div className="min-w-0 flex-1">
      <p className="font-display text-2xl font-bold">
        {formatPrice(p.price)}
        <span className="font-sans text-sm font-normal text-muted">{priceSuffix(p, t)}</span>
      </p>
      <p className="text-[13px] text-muted">{p.deposit > 0 ? t('Deposit {amount}', { amount: formatPrice(p.deposit) }) : t(p.priceNegotiable ? 'Negotiable' : 'No deposit')}</p>
    </div>
  );

  return (
    <>
      <div className="hidden flex-col gap-4 rounded-[20px] border border-line p-5 shadow-[0_12px_32px_rgba(17,24,39,0.06)] lg:flex">
        <div className="flex items-start gap-3">
          {price}
          <button onClick={() => void share()} aria-label={t('Share')} className="flex size-11 items-center justify-center rounded-full border border-line hover:bg-ground">
            <Share2 size={18} aria-hidden />
          </button>
          <button onClick={() => void toggleSave()} aria-pressed={!!saved} aria-label={t(saved ? 'Remove from saved' : 'Save')} className="flex size-11 items-center justify-center rounded-full border border-line hover:bg-ground">
            <Heart size={18} className={saved ? 'fill-midnight' : ''} aria-hidden />
          </button>
        </div>
        {shared && <p className="text-xs font-semibold text-teal-dark">{t('Link copied')}</p>}
        <div className="text-sm text-muted">{t('Brokerage:')} {p.brokerage > 0 ? formatPrice(p.brokerage) : t('None')}</div>
        <button onClick={openContact} className="btn-primary min-h-[52px]">
          <Phone size={18} aria-hidden /> {t('Call support')}
        </button>
        <button onClick={openContact} className="btn-teal-outline min-h-[52px]">
          <MessageCircle size={18} aria-hidden /> {t('WhatsApp support')}
        </button>
        {!user && <p className="text-center text-xs text-muted">{t('Log in with your phone number to contact support or save.')}</p>}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 border-t border-line bg-white px-4 pt-3 pb-[max(env(safe-area-inset-bottom),12px)] lg:hidden">
        {price}
        <button onClick={() => void toggleSave()} aria-pressed={!!saved} aria-label={t(saved ? 'Remove from saved' : 'Save')} className="flex size-[52px] shrink-0 items-center justify-center rounded-[14px] border border-line-2">
          <Heart size={20} className={saved ? 'fill-midnight' : ''} aria-hidden />
        </button>
        <button onClick={openContact} aria-label={t('WhatsApp support')} className="flex size-[52px] shrink-0 items-center justify-center rounded-[14px] border-[1.5px] border-teal text-teal">
          <MessageCircle size={20} aria-hidden />
        </button>
        <button onClick={openContact} className="btn-primary min-h-[52px] shrink-0 px-4">
          <Phone size={18} aria-hidden /> {t('Call')}
        </button>
      </div>

      <ContactDialog p={p} open={contact} onClose={() => setContact(false)} />
    </>
  );
}
