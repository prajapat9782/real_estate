'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface EnquiryResult {
  enquiryId: string;
  supportPhone: string;
  whatsappUrl: string;
}

/** Save + "Call support" + "WhatsApp" buttons on the property detail page. */
export function PropertyActions({ propertyId }: { propertyId: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [support, setSupport] = useState<EnquiryResult | null>(null);
  const [error, setError] = useState('');

  // Count the view from the browser (real visitor), once per page open.
  useEffect(() => {
    void api(`/properties/${propertyId}/view`, { method: 'POST' }).catch(() => {});
  }, [propertyId]);

  useEffect(() => {
    if (!user) return;
    api<{ isSaved?: boolean }>(`/properties/${propertyId}`)
      .then((p) => setSaved(!!p.isSaved))
      .catch(() => {});
  }, [user, propertyId]);

  const needLogin = () => router.push(`/login?next=/property/${propertyId}`);

  const toggleSave = async () => {
    if (!user) return needLogin();
    setBusy(true);
    try {
      await api(`/saved/${propertyId}`, { method: saved ? 'DELETE' : 'PUT' });
      setSaved(!saved);
    } finally {
      setBusy(false);
    }
  };

  const contact = async (channel: 'call' | 'whatsapp') => {
    if (!user) return needLogin();
    setError('');
    try {
      const res = await api<EnquiryResult>('/enquiries', { method: 'POST', body: { propertyId, channel } });
      setSupport(res);
      if (channel === 'whatsapp') window.open(res.whatsappUrl, '_blank', 'noopener');
      else window.location.href = `tel:${res.supportPhone}`;
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="space-y-2">
      <button className="btn-primary w-full py-3" onClick={() => void contact('call')}>📞 Call support team</button>
      <button className="btn w-full bg-green-600 py-3 text-white hover:bg-green-700" onClick={() => void contact('whatsapp')}>
        WhatsApp support
      </button>
      <button className="btn-outline w-full" disabled={busy} onClick={() => void toggleSave()}>
        {saved ? '♥ Saved' : '♡ Save for later'}
      </button>
      {support && (
        <p className="text-center text-xs text-gray-500">
          Support: <a className="text-brand-600" href={`tel:${support.supportPhone}`}>{support.supportPhone}</a>
        </p>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
      {!user && <p className="text-center text-xs text-gray-500">Login with your phone number to contact support or save.</p>}
    </div>
  );
}
