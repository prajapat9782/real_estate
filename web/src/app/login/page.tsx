'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { TokenPair } from '@/lib/types';

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next') ?? '/';
  const { login } = useAuth();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [devBypass, setDevBypass] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const requestOtp = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api<{ resendAfterSeconds: number; devBypass?: boolean }>('/auth/otp/request', {
        method: 'POST',
        body: { phone },
      });
      setDevBypass(!!res.devBypass);
      setWait(res.resendAfterSeconds);
      setStep('otp');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setError('');
    try {
      const tokens = await api<TokenPair>('/auth/otp/verify', { method: 'POST', body: { phone, code } });
      await login(tokens);
      router.replace(next.startsWith('/') ? next : '/');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-10 max-w-sm">
      <div className="card p-6">
        <h1 className="text-xl font-bold">Login</h1>
        <p className="mt-1 text-sm text-gray-500">Use your mobile number. We will send you an OTP.</p>

        {step === 'phone' ? (
          <form
            className="mt-6 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void requestOtp();
            }}
          >
            <label className="label" htmlFor="phone">Mobile number</label>
            <div className="flex">
              <span className="flex items-center rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 px-3 text-sm text-gray-600">+91</span>
              <input
                id="phone"
                className="input rounded-l-none"
                inputMode="numeric"
                maxLength={10}
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
            </div>
            <button className="btn-primary w-full" disabled={busy || phone.length !== 10}>
              {busy ? 'Sending…' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form
            className="mt-6 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void verify();
            }}
          >
            <p className="text-sm">
              OTP sent to <b>+91 {phone}</b>{' '}
              <button type="button" className="text-brand-600" onClick={() => setStep('phone')}>Change</button>
            </p>
            {devBypass && (
              <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                Local mode: no SMS is sent. Use the OTP_BYPASS_CODE from backend .env (default 123456).
              </p>
            )}
            <input
              className="input text-center text-lg tracking-[0.5em]"
              inputMode="numeric"
              maxLength={6}
              placeholder="••••••"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              autoFocus
              autoComplete="one-time-code"
            />
            <button className="btn-primary w-full" disabled={busy || code.length !== 6}>
              {busy ? 'Verifying…' : 'Verify & continue'}
            </button>
            <button type="button" className="btn-outline w-full" disabled={wait > 0 || busy} onClick={() => void requestOtp()}>
              {wait > 0 ? `Resend OTP in ${wait}s` : 'Resend OTP'}
            </button>
          </form>
        )}
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
