'use client';

import { ArrowRight, CheckCircle2, Clock, Code2, HomeIcon, Lock, MapPin, Search, ShieldCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Chip, cx, InfoBox, Logo, OptionTile, Pill } from '@/components/ui';
import { api } from '@/lib/api';
import { useAppData } from '@/lib/app-data';
import { useAuth } from '@/lib/auth';
import { prettyPhone } from '@/lib/format';
import type { Profile, Role, TokenPair } from '@/lib/types';

const SIGNUP_DONE = 'pa.signupDone';

function Benefits() {
  return (
    <section className="hidden flex-1 flex-col justify-center gap-7 md:flex">
      <div className="flex flex-col gap-3.5">
        <Pill tone="saffron" className="self-start">Kota · Jaipur · Sikar · Ajmer · Delhi</Pill>
        <h1 className="max-w-lg font-display text-[44px] leading-[1.08] font-bold">
          Moving to a new city? <span className="text-teal">Your room is one login away.</span>
        </h1>
        <p className="max-w-md text-[17px] leading-relaxed text-muted">Save properties, talk to our support team, and list your own PG or flat. Same account on the app and the website.</p>
      </div>
      <ul className="flex flex-col gap-3.5">
        {[
          [ShieldCheck, 'Every listing checked', 'Our team approves each property before it goes live.'],
          [Lock, 'Your number stays private', 'Owners and brokers never see it. Support handles every call.'],
          [MapPin, 'Near your coaching or college', 'See how far each place is from where you study or work.'],
        ].map(([Icon, t, d]) => {
          const I = Icon as typeof Lock;
          return (
            <li key={t as string} className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-teal-tint text-teal"><I size={18} aria-hidden /></span>
              <span className="flex flex-col">
                <span className="text-[15px] font-semibold">{t as string}</span>
                <span className="text-sm text-muted">{d as string}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function LoginFlow() {
  const router = useRouter();
  const next = useSearchParams().get('next') ?? '/';
  const safeNext = next.startsWith('/') ? next : '/';
  const { login, reload, user } = useAuth();
  const { cities, city: prefCity, setCity } = useAppData();

  const [step, setStep] = useState<'phone' | 'otp' | 'signup'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [devBypass, setDevBypass] = useState(false);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  // Signup
  const [name, setName] = useState('');
  const [intent, setIntent] = useState<'find' | 'list'>('find');
  const [city, setCityPick] = useState(prefCity);
  const [seller, setSeller] = useState<Role>('pg_owner');

  useEffect(() => setCityPick(prefCity), [prefCity]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const requestOtp = () =>
    run(async () => {
      const res = await api<{ resendAfterSeconds: number; devBypass?: boolean }>('/auth/otp/request', { method: 'POST', body: { phone } });
      setDevBypass(!!res.devBypass);
      setWait(res.resendAfterSeconds);
      setCode('');
      setStep('otp');
      setTimeout(() => codeRef.current?.focus(), 50);
    });

  const verify = (c = code) =>
    run(async () => {
      try {
        const tokens = await api<TokenPair>('/auth/otp/verify', { method: 'POST', body: { phone, code: c } });
        await login(tokens);
        const me = await api<Profile>('/users/me');
        let done = false;
        try {
          done = localStorage.getItem(SIGNUP_DONE) === '1';
        } catch {}
        if (!me.name && !done) setStep('signup');
        else router.replace(safeNext);
      } catch (e) {
        setCode('');
        throw e;
      }
    });

  const finish = (skip: boolean) =>
    run(async () => {
      if (!skip) {
        if (name.trim().length >= 2) await api('/users/me', { method: 'PATCH', body: { name: name.trim() } });
        if (intent === 'list') await api('/users/me/seller-role', { method: 'POST', body: { sellerType: seller } });
        else setCity(city);
        await reload();
      }
      try {
        localStorage.setItem(SIGNUP_DONE, '1');
      } catch {}
      router.replace(!skip && intent === 'list' ? '/seller/new' : safeNext);
    });

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-ground">
      <header className="flex h-16 items-center border-b border-line bg-white px-4 md:px-6">
        <Logo size={34} />
      </header>
      <div className="mx-auto flex w-full max-w-[1120px] flex-1 flex-wrap items-center gap-12 px-4 py-8 md:px-6 md:py-12">
        <Benefits />
        <section aria-labelledby="auth-title" className="flex w-full flex-col gap-5 rounded-[24px] border border-line bg-white p-6 shadow-[0_12px_32px_rgba(17,24,39,0.06)] md:max-w-[440px] md:p-8">
          {step === 'phone' && (
            <form
              className="flex flex-col gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (phone.length === 10) void requestOtp();
              }}
            >
              <div>
                <h2 id="auth-title" className="font-display text-[26px] font-bold">Login or sign up</h2>
                <p className="mt-1 text-sm text-muted">Enter your mobile number. We will send you a 6-digit OTP. New here? This creates your account.</p>
              </div>
              <div>
                <label htmlFor="phone" className="label">Mobile number</label>
                <div className="flex h-[54px] overflow-hidden rounded-xl border-2 border-teal shadow-[0_0_0_4px_#ccebe6]">
                  <span className="flex items-center gap-1.5 border-r border-line bg-ground px-3.5 font-semibold">
                    <span aria-hidden className="flex h-3.5 w-5 flex-col overflow-hidden rounded-[2px] border border-line">
                      <span className="flex-1 bg-[#ff9933]" />
                      <span className="flex-1 bg-white" />
                      <span className="flex-1 bg-[#138808]" />
                    </span>
                    +91
                  </span>
                  <input
                    id="phone"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    autoFocus
                    maxLength={10}
                    placeholder="98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    className="min-w-0 flex-1 px-3.5 text-lg font-semibold tracking-wide outline-none"
                  />
                </div>
                <p className="mt-2 text-[13px] text-muted">10-digit number. We will never share it.</p>
              </div>
              <InfoBox icon={ShieldCheck}>Your number is never shown to owners or brokers. Our support team helps you with every property.</InfoBox>
              <button className="btn-primary min-h-[54px]" disabled={busy || phone.length !== 10}>
                {busy ? 'Sending…' : 'Send OTP'}
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form
              className="flex flex-col gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.length === 6) void verify();
              }}
            >
              <div>
                <h2 id="auth-title" className="font-display text-[26px] font-bold">Verify your number</h2>
                <p className="mt-1 text-sm text-muted">
                  Enter the 6-digit code sent to <b className="text-midnight">{prettyPhone(phone)}</b>.{' '}
                  <button type="button" onClick={() => setStep('phone')} className="font-semibold text-teal-dark underline">Change</button>
                </p>
              </div>
              <div className="relative" onClick={() => codeRef.current?.focus()}>
                <label htmlFor="otp" className="sr-only">One-time password</label>
                <input
                  ref={codeRef}
                  id="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setCode(v);
                    if (v.length === 6) void verify(v);
                  }}
                  className="absolute inset-0 opacity-0"
                />
                <div aria-hidden className="grid grid-cols-6 gap-2">
                  {Array.from({ length: 6 }, (_, i) => (
                    <span
                      key={i}
                      className={cx(
                        'flex h-14 items-center justify-center rounded-xl text-2xl font-bold transition',
                        error ? 'border border-danger' : i === code.length ? 'border-2 border-teal shadow-[0_0_0_4px_#ccebe6]' : 'border border-line-2',
                        i < code.length ? 'bg-ground' : 'bg-white',
                      )}
                    >
                      {code[i] ?? ''}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted">Didn&apos;t get it?</span>
                {wait > 0 ? (
                  <span className="flex items-center gap-1.5 font-medium text-muted"><Clock size={15} aria-hidden /> Resend in 0:{String(wait).padStart(2, '0')}</span>
                ) : (
                  <button type="button" onClick={() => void requestOtp()} className="font-semibold text-teal-dark">Resend OTP</button>
                )}
              </div>
              {devBypass ? (
                <InfoBox icon={Code2} warning>Local mode: no SMS is sent. Use OTP_BYPASS_CODE from the backend .env (default 123456).</InfoBox>
              ) : (
                <InfoBox icon={ShieldCheck} warning>Our team will never ask you for this code.</InfoBox>
              )}
              <button className="btn-primary min-h-[54px]" disabled={busy || code.length !== 6}>
                {busy ? 'Verifying…' : 'Verify & continue'}
              </button>
            </form>
          )}

          {step === 'signup' && (
            <div className="flex flex-col gap-5">
              <Pill tone="teal" icon={CheckCircle2} className="self-start">{prettyPhone(user?.phone ?? phone)} verified</Pill>
              <div>
                <h2 id="auth-title" className="font-display text-[26px] leading-tight font-bold">Welcome! Tell us a little about you</h2>
                <p className="mt-1 text-sm text-muted">Takes 20 seconds. You can change this later in your profile.</p>
              </div>
              <div>
                <label htmlFor="name" className="label">Your name</label>
                <input id="name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
              </div>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-[13px] font-semibold text-ink-2">What brings you here?</legend>
                <OptionTile
                  title="I am looking for a place"
                  subtitle="PG, hostel, room or flat to rent or buy"
                  selected={intent === 'find'}
                  onClick={() => setIntent('find')}
                  leading={<span className={cx('flex size-11 shrink-0 items-center justify-center rounded-xl', intent === 'find' ? 'bg-teal text-white' : 'bg-fill')}><Search size={20} aria-hidden /></span>}
                />
                <OptionTile
                  title="I want to list a property"
                  subtitle="Owner, PG / hostel, broker or builder"
                  selected={intent === 'list'}
                  onClick={() => setIntent('list')}
                  leading={<span className={cx('flex size-11 shrink-0 items-center justify-center rounded-xl', intent === 'list' ? 'bg-teal text-white' : 'bg-fill')}><HomeIcon size={20} aria-hidden /></span>}
                />
              </fieldset>
              {intent === 'find' ? (
                <fieldset>
                  <legend className="mb-2.5 text-[13px] font-semibold text-ink-2">Which city are you moving to?</legend>
                  <div className="flex flex-wrap gap-2">
                    {cities.map((c) => <Chip key={c.slug} selected={city === c.slug} onClick={() => setCityPick(c.slug)}>{c.name}</Chip>)}
                  </div>
                </fieldset>
              ) : (
                <fieldset>
                  <legend className="mb-2.5 text-[13px] font-semibold text-ink-2">You are a…</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {([['owner', 'Owner'], ['pg_owner', 'PG / Hostel'], ['broker', 'Broker'], ['builder', 'Builder']] as [Role, string][]).map(([id, l]) => (
                      <button key={id} type="button" aria-pressed={seller === id} onClick={() => setSeller(id)} className={cx('min-h-12 rounded-xl text-sm font-semibold', seller === id ? 'border-2 border-teal bg-teal-tint text-teal-dark' : 'border border-line-2')}>
                        {l}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2.5 text-xs text-muted">Our team checks every listing before it goes live.</p>
                </fieldset>
              )}
              <button className="btn-primary min-h-[54px]" disabled={busy} onClick={() => void finish(false)}>
                {intent === 'find' ? 'Start searching' : 'Add my first property'} <ArrowRight size={18} aria-hidden />
              </button>
              <button className="btn-quiet" disabled={busy} onClick={() => void finish(true)}>Skip for now</button>
            </div>
          )}

          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          {step !== 'signup' && (
            <p className="text-center text-xs text-muted">
              By continuing you agree to our <a href="/legal" className="font-semibold text-teal-dark">Terms</a> and <a href="/legal" className="font-semibold text-teal-dark">Privacy Policy</a>. Admin and support staff use this same login.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginFlow />
    </Suspense>
  );
}
