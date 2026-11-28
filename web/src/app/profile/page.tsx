'use client';

import { Bell, ChevronRight, FileText, GraduationCap, Headphones, HomeIcon, Languages, MessageCircle, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DeleteAccountDialog, LanguageDialog, LogoutDialog } from '@/components/dialogs';
import { RequireAuth } from '@/components/RequireAuth';
import { Pill } from '@/components/ui';
import { api } from '@/lib/api';
import { useAppData } from '@/lib/app-data';
import { useAuth } from '@/lib/auth';
import { initials, prettyPhone, SELLER_LABEL } from '@/lib/format';
import type { Role } from '@/lib/types';

function Row({ icon: Icon, label, value, href, onClick }: { icon: typeof Bell; label: string; value?: string | null; href?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-fill"><Icon size={18} aria-hidden /></span>
      <span className="flex-1 text-[15px] font-medium">{label}</span>
      {value && <span className="text-[13px] text-muted">{value}</span>}
      <ChevronRight size={18} className="text-faint" aria-hidden />
    </>
  );
  const cls = 'flex min-h-14 w-full items-center gap-3.5 border-b border-hair text-left hover:bg-ground/60';
  return href ? <Link href={href} className={cls}>{inner}</Link> : <button onClick={onClick} className={cls}>{inner}</button>;
}

function ProfileView() {
  const { user, reload } = useAuth();
  const { unread, language, coaching } = useAppData();
  const [dialog, setDialog] = useState<'logout' | 'delete' | 'lang' | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [msg, setMsg] = useState('');
  if (!user) return null;
  const sellerRoles = user.roles.filter((r): r is Role => ['owner', 'broker', 'pg_owner', 'builder'].includes(r));

  const save = async () => {
    setMsg('');
    try {
      await api('/users/me', { method: 'PATCH', body: { ...(name.trim() ? { name: name.trim() } : {}), ...(email.trim() ? { email: email.trim() } : {}) } });
      await reload();
      setEditing(false);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-[28px] font-bold">Profile</h1>

      <section className="rounded-2xl border border-line p-4">
        <div className="flex items-center gap-3.5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-teal font-display text-xl font-bold text-white">{initials(user.name, user.phone)}</span>
          <div className="min-w-0 flex-1">
            <p className={user.name ? 'text-[17px] font-semibold' : 'text-[17px] font-semibold text-muted'}>{user.name ?? 'Add your name'}</p>
            <p className="text-[13px] text-muted">{prettyPhone(user.phone)}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {user.roles.includes('buyer') && <Pill tone="teal">Buyer</Pill>}
              {sellerRoles.map((r) => <Pill key={r} tone="saffronTint">{SELLER_LABEL[r]}</Pill>)}
              {user.roles.includes('admin') && <Pill>Admin</Pill>}
            </div>
          </div>
          <button onClick={() => setEditing(!editing)} aria-label="Edit profile" aria-expanded={editing} className="flex size-11 items-center justify-center rounded-full border border-line hover:bg-ground"><Pencil size={17} aria-hidden /></button>
        </div>
        {editing && (
          <div className="mt-5 flex flex-col gap-4 border-t border-hair pt-5">
            <div>
              <label htmlFor="p-name" className="label">Full name</label>
              <input id="p-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
            <div>
              <label htmlFor="p-email" className="label">Email <span className="font-normal text-muted">(optional)</span></label>
              <input id="p-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            </div>
            <p className="text-xs text-muted">To change your mobile number, contact support.</p>
            {msg && <p className="text-sm text-danger">{msg}</p>}
            <div className="flex gap-2">
              <button className="btn-outline" onClick={() => setEditing(false)}>Cancel</button>
              <button className="btn-primary flex-1" onClick={() => void save()}>Save changes</button>
            </div>
          </div>
        )}
      </section>

      <section>
        <span className="section-label">Activity</span>
        <Row icon={MessageCircle} label="My enquiries" href="/enquiries" />
        <Row icon={Bell} label="Notifications" value={unread ? `${unread} new` : null} href="/notifications" />
        {!user.isSeller && <Row icon={HomeIcon} label="List your property" href="/seller" />}
      </section>

      <section>
        <span className="section-label">App</span>
        <Row icon={Languages} label="Language" value={language === 'hi' ? 'हिंदी' : 'English'} onClick={() => setDialog('lang')} />
        <Row icon={GraduationCap} label="Coaching / college" value={coaching?.name} href="/coaching" />
        <Row icon={Headphones} label="Help & support" href="/help" />
        <Row icon={FileText} label="Terms & privacy" href="/legal" />
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <button className="btn-outline min-h-12" onClick={() => setDialog('logout')}>Log out</button>
        <button className="btn min-h-12 text-danger hover:bg-danger-soft" onClick={() => setDialog('delete')}>Delete account</button>
      </div>

      <LogoutDialog open={dialog === 'logout'} onClose={() => setDialog(null)} />
      <DeleteAccountDialog open={dialog === 'delete'} onClose={() => setDialog(null)} />
      <LanguageDialog open={dialog === 'lang'} onClose={() => setDialog(null)} />
    </div>
  );
}

export default function ProfilePage() {
  return (
    <RequireAuth>
      <ProfileView />
    </RequireAuth>
  );
}
