'use client';

import { Check, Headphones, KeyRound, Lock, LogOut, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAppData, useT } from '@/lib/app-data';
import { useAuth } from '@/lib/auth';
import { formatPrice, shortSuffix } from '@/lib/format';
import type { Property } from '@/lib/types';
import { cx, IconBadge, Modal, OptionTile, Pill } from './ui';

// ---------------------------------------------------------------- contact support

export function ContactDialog({ p, open, onClose }: { p: Property; open: boolean; onClose: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const go = async (channel: 'call' | 'whatsapp') => {
    setBusy(channel);
    setError('');
    try {
      const res = await api<{ supportPhone: string; whatsappUrl: string }>('/enquiries', { method: 'POST', body: { propertyId: p.id, channel } });
      if (channel === 'whatsapp') window.open(res.whatsappUrl, '_blank', 'noopener');
      else window.location.href = `tel:${res.supportPhone}`;
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="contact-title">
      <div className="flex flex-col gap-4 p-5 pt-4 sm:p-6">
        <div className="flex items-center gap-4">
          <IconBadge icon={Headphones} size={60} />
          <div>
            <h2 id="contact-title" className="font-display text-[22px] font-bold">
              {t('Talk to our team')}
            </h2>
            <p className="text-[13px] text-muted">{t('We know this property and the owner.')}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-[14px] bg-ground px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{p.title}</p>
            <p className="text-xs text-muted">
              {p.locality} · {formatPrice(p.price)}
              {shortSuffix(p.priceUnit, t)}
            </p>
          </div>
          <Pill tone="saffron">#{p.listingNo}</Pill>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={() => void go('call')} disabled={!!busy} className="flex flex-col items-start gap-3.5 rounded-[20px] bg-midnight p-4 text-left text-white transition hover:bg-black disabled:opacity-60">
            <span className="flex size-10 items-center justify-center rounded-xl bg-white/12">
              <Phone size={19} aria-hidden />
            </span>
            <span>
              <span className="block font-semibold">{t(busy === 'call' ? 'Opening…' : 'Call now')}</span>
              <span className="text-xs text-[#d1d5db]">{t('Talk in Hindi or English')}</span>
            </span>
          </button>
          <button onClick={() => void go('whatsapp')} disabled={!!busy} className="flex flex-col items-start gap-3.5 rounded-[20px] border border-teal-ring bg-teal-tint p-4 text-left transition hover:bg-[#dcefeb] disabled:opacity-60">
            <span className="flex size-10 items-center justify-center rounded-xl bg-teal text-white">
              <MessageCircle size={19} aria-hidden />
            </span>
            <span>
              <span className="block font-semibold">{t(busy === 'whatsapp' ? 'Opening…' : 'WhatsApp')}</span>
              <span className="text-xs text-teal-dark">{t('Message with listing no.')}</span>
            </span>
          </button>
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Lock size={15} className="mt-px shrink-0 text-teal" aria-hidden />
          {t('Your number is not shared with the owner. Never pay before you visit.')}
        </p>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- city

export function CityDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { cities, city, setCity } = useAppData();
  const [sel, setSel] = useState(city);
  const name = cities.find((c) => c.slug === sel)?.name ?? sel;
  return (
    <Modal open={open} onClose={onClose} labelledBy="city-title">
      <div className="flex flex-col gap-4 p-5 pt-4 sm:p-6">
        <div>
          <h2 id="city-title" className="font-display text-[22px] font-bold">
            {t('Where are you moving?')}
          </h2>
          <p className="text-[13px] text-muted">{t('We show rooms in these cities for now.')}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {cities.map((c, i) => (
            <div key={c.slug} className={cx(i === cities.length - 1 && cities.length % 2 === 1 && 'col-span-2')}>
              <OptionTile title={c.name} subtitle={c.nameHi} selected={sel === c.slug} onClick={() => setSel(c.slug)} />
            </div>
          ))}
        </div>
        <button
          className="btn-primary min-h-[52px]"
          onClick={() => {
            setCity(sel);
            onClose();
          }}
        >
          {t('Show rooms in {city}', { city: name })}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- language

export function LanguageDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { language, setLanguage } = useAppData();
  const [sel, setSel] = useState(language);
  const badge = (t: string, on: boolean) => (
    <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold', on ? 'bg-teal text-white' : 'bg-fill')}>{t}</span>
  );
  return (
    <Modal open={open} onClose={onClose} labelledBy="lang-title">
      <div className="flex flex-col gap-4 p-5 pt-4 sm:p-6">
        <div className="flex items-center gap-4">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-teal-tint" style={{ boxShadow: '0 0 0 8px #f4faf8' }}>
            <span className="flex size-11 items-center justify-center rounded-full bg-teal font-bold text-white">अ</span>
          </span>
          <div>
            <h2 id="lang-title" className="font-display text-[22px] font-bold">
              {t('App language')}
            </h2>
            <p className="text-[13px] text-muted">{t('भाषा चुनें · Choose language')}</p>
          </div>
        </div>
        <OptionTile title={t('English')} subtitle={t('Default')} leading={badge('EN', sel === 'en')} selected={sel === 'en'} onClick={() => setSel('en')} />
        <OptionTile title="हिंदी" subtitle={t('Hindi')} leading={badge('हि', sel === 'hi')} selected={sel === 'hi'} onClick={() => setSel('hi')} />
        <button
          className="btn-primary min-h-[52px]"
          onClick={() => {
            setLanguage(sel);
            onClose();
          }}
        >
          {t('Save')}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- log out

export function LogoutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { logout } = useAuth();
  const router = useRouter();
  return (
    <Modal open={open} onClose={onClose} labelledBy="logout-title" variant="center">
      <div className="flex flex-col items-center gap-4 p-6 pt-8 text-center">
        <IconBadge icon={LogOut} tone="saffron" />
        <div>
          <h2 id="logout-title" className="font-display text-[22px] font-bold">
            {t('Log out?')}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{t('Your saved places and listings stay safe. Log in again with your phone number any time.')}</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2.5">
          <button className="btn-outline min-h-[50px]" onClick={onClose}>
            {t('Stay')}
          </button>
          <button
            className="btn-primary min-h-[50px]"
            onClick={async () => {
              await logout();
              onClose();
              router.push('/');
            }}
          >
            {t('Log out')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- delete account

export function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { logout } = useAuth();
  const router = useRouter();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ok = typed.trim().toUpperCase() === 'DELETE';

  const del = async () => {
    setBusy(true);
    try {
      await api('/users/me', { method: 'DELETE' });
      await logout();
      router.push('/');
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="del-title">
      <div className="flex flex-col gap-4 p-5 pt-6 sm:p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <IconBadge icon={Trash2} tone="danger" />
          <h2 id="del-title" className="mt-2 font-display text-[22px] font-bold">
            {t('Delete your account?')}
          </h2>
          <p className="text-sm text-muted">{t("This can't be undone. You will lose:")}</p>
        </div>
        <ul className="flex flex-col gap-2.5 rounded-2xl bg-ground p-3.5 text-sm">
          {['Your saved properties', 'Your listings, with their views and enquiries', 'Your profile and enquiry history'].map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <span className="size-1.5 rounded-full bg-danger" />
              {t(item)}
            </li>
          ))}
        </ul>
        <div>
          <label htmlFor="del-confirm" className="label">
            {t('Type DELETE to confirm')}
          </label>
          <input id="del-confirm" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('DELETE')} autoComplete="off" />
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="grid grid-cols-2 gap-2.5">
          <button className="btn-primary min-h-[52px]" onClick={onClose}>
            {t('Keep account')}
          </button>
          <button className={ok ? 'btn-danger min-h-[52px]' : 'btn-outline min-h-[52px] text-faint'} disabled={!ok || busy} onClick={() => void del()}>
            {t(busy ? 'Deleting…' : 'Delete')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- mark rented / sold

export function MarkRentedDialog({ p, open, onClose, onDone }: { p: Property; open: boolean; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const [where, setWhere] = useState<'app' | 'other'>('app');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const rent = p.listingType === 'rent';
  const confirm = async () => {
    setBusy(true);
    try {
      await api(`/properties/${p.id}/status`, { method: 'PATCH', body: { status: rent ? 'rented' : 'sold' } });
      onDone();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} labelledBy="rented-title">
      <div className="flex flex-col gap-4 p-5 pt-6 sm:p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <IconBadge icon={KeyRound} tone="saffron" />
          <h2 id="rented-title" className="mt-2 font-display text-[22px] font-bold">
            {t(rent ? 'Got a tenant? Congrats!' : 'Sold? Congrats!')}
          </h2>
          <p className="text-sm leading-relaxed text-muted">{t('{title} will be hidden from search. You can make it live again any time.', { title: p.title })}</p>
        </div>
        <p className="text-[13px] font-semibold text-ink-2">{t(rent ? 'Where did you find them?' : 'Who bought it?')}</p>
        <OptionTile title={t('Through RoomSetu')} selected={where === 'app'} onClick={() => setWhere('app')} />
        <OptionTile title={t('Somewhere else')} selected={where === 'other'} onClick={() => setWhere('other')} />
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="grid grid-cols-2 gap-2.5">
          <button className="btn-outline min-h-[52px]" onClick={onClose}>
            {t('Not yet')}
          </button>
          <button className="btn-primary min-h-[52px]" disabled={busy} onClick={() => void confirm()}>
            {t(rent ? 'Mark rented' : 'Mark sold')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- listing submitted

export function SubmittedDialog({ open, isEdit, onListings, onAnother }: { open: boolean; isEdit: boolean; onListings: () => void; onAnother: () => void }) {
  const t = useT();
  const step = (label: string, state: 0 | 1 | 2) => (
    <li className="flex items-center gap-2.5 text-sm">
      <span
        className={cx(
          'flex size-[22px] items-center justify-center rounded-full',
          state === 2 ? 'bg-teal text-white' : state === 1 ? 'border-[6px] border-saffron bg-white' : 'border-2 border-line-2',
        )}
      >
        {state === 2 && <Check size={13} strokeWidth={3} aria-hidden />}
      </span>
      <span className={state === 0 ? 'font-medium text-muted-2' : 'font-semibold'}>{t(label)}</span>
      {state === 1 && (
        <Pill tone="saffronTint" className="ml-auto">
          {t('Now')}
        </Pill>
      )}
    </li>
  );
  return (
    <Modal open={open} onClose={onListings} labelledBy="sub-title" variant="center">
      <div className="flex flex-col items-center gap-4 p-6 pt-8 text-center">
        <span className="relative flex size-[120px] items-center justify-center rounded-full bg-teal-soft">
          <span className="absolute top-1.5 right-3.5 size-2.5 rounded-full bg-saffron" />
          <span className="absolute bottom-3.5 left-2 size-[7px] rounded-full bg-teal" />
          <span className="absolute top-6 left-1 size-[5px] rounded-full bg-saffron" />
          <span className="flex size-[88px] items-center justify-center rounded-full bg-teal-tint">
            <span className="flex size-[60px] items-center justify-center rounded-full bg-teal text-white shadow-[0_8px_20px_rgba(15,118,110,0.35)]">
              <Check size={30} strokeWidth={2.6} aria-hidden />
            </span>
          </span>
        </span>
        <div>
          <h2 id="sub-title" className="font-display text-[26px] font-bold">
            {t('Sent for review')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {t(isEdit ? 'Our team will check your changes. We will notify you when it is live again.' : 'Our team will check your listing. We will notify you as soon as it is live.')}
          </p>
        </div>
        <ol className="flex w-full flex-col gap-3 rounded-2xl bg-ground p-3.5 text-left">
          {step('Submitted', 2)}
          {step('Team review', 1)}
          {step('Live for buyers', 0)}
        </ol>
        <div className="flex w-full flex-col gap-1">
          <button className="btn-primary min-h-[52px]" onClick={onListings}>
            {t('Go to my listings')}
          </button>
          <button className="btn-quiet min-h-12" onClick={onAnother}>
            {t('Add another property')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
