'use client';

import { Bell, Check, ImagePlus, Megaphone, Search, Send, Trash2, User as UserIcon, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chip, cx, IconBadge, Modal, Segmented, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { initials, prettyPhone, SELLER_LABEL, timeAgo } from '@/lib/format';
import type { Paginated, Profile } from '@/lib/types';

const GROUPS: [string, string][] = [
  ['buyer', 'Buyers'],
  ['seller', 'All sellers'],
  ['owner', 'Owners'],
  ['pg_owner', 'PG / Hostel owners'],
  ['broker', 'Brokers'],
  ['builder', 'Builders'],
  ['support', 'Support team'],
  ['admin', 'Admins'],
];
const ROUTES: [string, string][] = [
  ['/notifications', 'Notifications'],
  ['/', 'Home'],
  ['/saved', 'Saved'],
  ['/seller', 'My listings'],
  ['/seller/new', 'Add property'],
  ['/help', 'Help'],
  ['custom', 'Custom path…'],
];
const ROLE_LABEL: Record<string, string> = { buyer: 'Buyer', support: 'Support', admin: 'Admin', ...SELLER_LABEL };

interface Broadcast {
  id: string;
  audience: string;
  groups: string[];
  title: string;
  body: string;
  imageUrl: string | null;
  priority: string;
  route: string | null;
  users: number;
  devices: number;
  sent: number;
  failed: number;
  createdAt: string;
}

/** Pick users: search the user list and tick as many as you like. */
function UserPicker({ selected, setSelected }: { selected: Profile[]; setSelected: (u: Profile[]) => void }) {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Profile[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      api<Paginated<Profile>>(`/admin/users?limit=30${q ? `&q=${encodeURIComponent(q)}` : ''}`).then((r) => setRows(r.items)).catch(() => setRows([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  const isOn = (id: string) => selected.some((u) => u.id === id);
  const toggle = (u: Profile) => setSelected(isOn(u.id) ? selected.filter((x) => x.id !== u.id) : [...selected, u]);
  const visible = (rows ?? []).filter((u) => !u.isBlocked);
  const allShownOn = visible.length > 0 && visible.every((u) => isOn(u.id));

  return (
    <div className="flex flex-col gap-3">
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((u) => (
            <span key={u.id} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-teal px-3 text-xs font-semibold text-white">
              {u.name ?? prettyPhone(u.phone)}
              <button aria-label={`Remove ${u.name ?? u.phone}`} onClick={() => toggle(u)} className="-mr-1.5 flex size-6 items-center justify-center rounded-full hover:bg-white/20"><X size={12} /></button>
            </span>
          ))}
          <button onClick={() => setSelected([])} className="btn-quiet min-h-8 text-xs">Clear</button>
        </div>
      )}
      <div className="flex h-12 items-center gap-2 rounded-xl bg-fill px-3.5">
        <Search size={17} className="text-muted" aria-hidden />
        <label htmlFor="np-q" className="sr-only">Search users</label>
        <input id="np-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
        <button
          type="button"
          disabled={!visible.length}
          onClick={() => setSelected(allShownOn ? selected.filter((s) => !visible.some((v) => v.id === s.id)) : [...selected, ...visible.filter((v) => !isOn(v.id))])}
          className="shrink-0 text-xs font-semibold text-teal-dark disabled:opacity-40"
        >
          {allShownOn ? 'Unselect shown' : 'Select all shown'}
        </button>
      </div>
      <div className="max-h-[340px] overflow-y-auto rounded-xl border border-line">
        {!rows ? (
          <Spinner />
        ) : visible.length === 0 ? (
          <p className="p-4 text-sm text-muted">No one matches.</p>
        ) : (
          visible.map((u) => (
            <button key={u.id} type="button" role="checkbox" aria-checked={isOn(u.id)} onClick={() => toggle(u)} className={cx('flex w-full items-center gap-3 border-b border-hair px-3 py-2.5 text-left last:border-0', isOn(u.id) ? 'bg-teal-soft' : 'hover:bg-ground')}>
              <span className={cx('flex size-5 shrink-0 items-center justify-center rounded-md border-2', isOn(u.id) ? 'border-teal bg-teal text-white' : 'border-line-2')}>{isOn(u.id) && <Check size={13} strokeWidth={3} />}</span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal-tint font-display text-xs font-bold text-teal-dark">{initials(u.name, u.phone)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{u.name ?? 'No name'}</span>
                <span className="block text-xs text-muted">{prettyPhone(u.phone)} · {u.roles.map((r) => ROLE_LABEL[r] ?? r).join(', ')}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

/** How it will look on a phone. */
function PhonePreview({ title, body, image }: { title: string; body: string; image: string }) {
  return (
    <div className="rounded-[22px] bg-[#1F2937] p-3">
      <div className="rounded-2xl bg-white/95 p-3 shadow-lg">
        <div className="flex items-center gap-2 text-[11px] text-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/propzy-icon.png" alt="" className="size-4 rounded" /> Propzy · now
        </div>
        <div className="mt-1.5 flex gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{title || (body ? '' : 'Title')}</p>
            <p className="line-clamp-3 text-[13px] text-ink-2">{body || (title ? '' : 'Description')}</p>
          </div>
          {image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
          )}
        </div>
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="mt-2.5 aspect-[2/1] w-full rounded-xl object-cover" />
        )}
      </div>
    </div>
  );
}

/** Push straight to one phone token, to check Firebase without logging in on the phone. */
function TestToken() {
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ ok: boolean; text: string } | null>(null);
  const test = async () => {
    setBusy(true);
    setOut(null);
    try {
      const r = await api<{ pushReady: boolean; sent: number; failed: number; errors: Record<string, number> }>('/admin/notifications/test-token', { method: 'POST', body: { token: token.trim() } });
      setOut(
        !r.pushReady
          ? { ok: false, text: 'Firebase is not set up on the backend (FIREBASE_SERVICE_ACCOUNT_PATH), so nothing was sent.' }
          : r.sent
            ? { ok: true, text: 'Google accepted it. It should show on the phone now.' }
            : { ok: false, text: `Not sent: ${Object.keys(r.errors).join(', ') || 'unknown error'}` },
      );
    } catch (e) {
      setOut({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card flex flex-col gap-3 p-5">
      <div>
        <h2 className="font-display text-lg font-bold">Test a phone token</h2>
        <p className="text-[13px] text-muted">Paste an FCM token from the app log to check that this backend can reach the phone. Nothing is saved.</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="np-token" className="sr-only">FCM token</label>
        <input id="np-token" className="input font-mono text-xs" placeholder="da5GGXo5SOia…:APA91b…" value={token} onChange={(e) => setToken(e.target.value)} />
        <button className="btn-outline min-h-[52px] shrink-0" disabled={busy || token.trim().length < 20} onClick={() => void test()}>
          <Send size={16} aria-hidden /> {busy ? 'Sending…' : 'Send test'}
        </button>
      </div>
      {out && <p role="status" className={cx('rounded-xl p-3 text-sm', out.ok ? 'bg-ok-tint text-ok-text' : 'bg-danger-tint text-danger')}>{out.text}</p>}
    </section>
  );
}

export default function AdminNotificationsPage() {
  const [mode, setMode] = useState<'broadcast' | 'single'>('broadcast');
  const [scope, setScope] = useState<'all' | 'groups'>('all');
  const [groups, setGroups] = useState<string[]>([]);
  const [picked, setPicked] = useState<Profile[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [priority, setPriority] = useState<'high' | 'normal'>('high');
  const [route, setRoute] = useState('/notifications');
  const [customRoute, setCustomRoute] = useState('');
  const [reach, setReach] = useState<{ users: number; devices: number; pushReady: boolean } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [history, setHistory] = useState<Broadcast[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const audience = useMemo(
    () => (mode === 'single' ? { audience: 'users', userIds: picked.map((u) => u.id) } : scope === 'all' ? { audience: 'all' } : { audience: 'groups', groups }),
    [mode, scope, groups, picked],
  );
  const audienceOk = mode === 'single' ? picked.length > 0 : scope === 'all' || groups.length > 0;
  const hasText = title.trim().length > 0 || body.trim().length > 0;
  const finalRoute = route === 'custom' ? customRoute.trim() : route;
  const routeOk = /^\/[A-Za-z0-9/_\-?=&.%]*$/.test(finalRoute);

  useEffect(() => {
    if (!audienceOk) return setReach(null);
    const t = setTimeout(() => {
      api<{ users: number; devices: number; pushReady: boolean }>('/admin/notifications/preview', { method: 'POST', body: audience }).then(setReach).catch(() => setReach(null));
    }, 250);
    return () => clearTimeout(t);
  }, [audience, audienceOk]);

  const loadHistory = useCallback(() => {
    api<Paginated<Broadcast>>('/admin/notifications?limit=20').then((r) => setHistory(r.items)).catch(() => setHistory([]));
  }, []);
  useEffect(loadHistory, [loadHistory]);

  const upload = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('image', f);
      setImage((await api<{ url: string }>('/admin/notifications/image', { method: 'POST', body: form })).url);
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const send = async () => {
    setConfirm(false);
    setBusy(true);
    setResult(null);
    try {
      const r = await api<{ users: number; devices: number; sent: number; failed: number; errors: Record<string, number>; pushReady: boolean }>('/admin/notifications/send', {
        method: 'POST',
        body: { ...audience, ...(title.trim() ? { title: title.trim() } : {}), ...(body.trim() ? { body: body.trim() } : {}), ...(image ? { imageUrl: image } : {}), priority, route: finalRoute },
      });
      const why = Object.entries(r.errors ?? {}).map(([code, n]) => `${n}× ${code.replace('messaging/', '')}`).join(', ');
      setResult({
        ok: r.pushReady && r.failed === 0 && r.devices > 0,
        text: !r.pushReady
          ? `Saved to ${r.users} in-app inbox${r.users === 1 ? '' : 'es'}, but NO push was sent: Firebase is not set up on the backend (FIREBASE_SERVICE_ACCOUNT_PATH).`
          : r.devices === 0
            ? `Saved to ${r.users} in-app inbox${r.users === 1 ? '' : 'es'}. No push: none of them has a phone registered (log in on the app first).`
            : `Sent to ${r.users} ${r.users === 1 ? 'person' : 'people'}: ${r.sent} of ${r.devices} phones got it${r.failed ? `. Failed: ${why}` : '.'}`,
      });
      loadHistory();
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const canSend = audienceOk && hasText && routeOk && !busy && !uploading;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-[28px] font-bold">Notifications</h1>
        <p className="text-sm text-muted">Send a push notification to everyone, a group, or chosen people. It also goes to their in-app notifications.</p>
      </div>

      {reach && !reach.pushReady && (
        <div role="alert" className="rounded-2xl border border-danger/30 bg-danger-tint p-4 text-sm text-danger">
          <b>Push is off on this backend.</b> Messages will only reach the in-app notification list. Put the Firebase service account JSON on the
          server and set <code className="rounded bg-white/60 px-1">FIREBASE_SERVICE_ACCOUNT_PATH</code> in <code className="rounded bg-white/60 px-1">backend/.env</code>, then restart the backend.
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5">
          {/* 1 · who */}
          <section className="card flex flex-col gap-4 p-5">
            <p className="section-label">1 · Who gets it</p>
            <Segmented<'broadcast' | 'single'> label="Send type" options={[['broadcast', 'Broadcast'], ['single', 'Single / chosen users']]} value={mode} onChange={setMode} />
            {mode === 'broadcast' ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Chip dark selected={scope === 'all'} onClick={() => setScope('all')}>All users</Chip>
                  <Chip dark selected={scope === 'groups'} onClick={() => setScope('groups')}>Groups</Chip>
                </div>
                {scope === 'groups' && (
                  <div className="flex flex-wrap gap-2">
                    {GROUPS.map(([id, l]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={groups.includes(id)}
                        onClick={() => setGroups(groups.includes(id) ? groups.filter((g) => g !== id) : [...groups, id])}
                        className={cx('inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold', groups.includes(id) ? 'border-teal bg-teal-tint text-teal-dark' : 'border-line-2')}
                      >
                        {groups.includes(id) && <Check size={14} aria-hidden />} {l}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <UserPicker selected={picked} setSelected={setPicked} />
            )}
            <p className="flex items-center gap-2 rounded-xl bg-ground px-3.5 py-2.5 text-sm">
              <UserIcon size={16} className="text-teal" aria-hidden />
              {!audienceOk ? (
                <span className="text-muted">{mode === 'single' ? 'Pick at least one user' : 'Pick at least one group'}</span>
              ) : reach ? (
                <span><b>{reach.users}</b> {reach.users === 1 ? 'person' : 'people'} · <b>{reach.devices}</b> {reach.devices === 1 ? 'phone' : 'phones'} with the app</span>
              ) : (
                <span className="text-muted">Counting…</span>
              )}
            </p>
          </section>

          {/* 2 · what */}
          <section className="card flex flex-col gap-4 p-5">
            <p className="section-label">2 · Message</p>
            <div>
              <label htmlFor="np-title" className="label flex justify-between">Title <span className="font-normal text-muted">{title.length}/120</span></label>
              <input id="np-title" className="input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. New PGs in Talwandi" />
            </div>
            <div>
              <label htmlFor="np-body" className="label flex justify-between">Description <span className="font-normal text-muted">{body.length}/400</span></label>
              <textarea id="np-body" className="input min-h-24" maxLength={400} value={body} onChange={(e) => setBody(e.target.value)} placeholder="e.g. 12 new places were added this week. Have a look!" />
              {!hasText && <p className="mt-1 text-xs text-saffron-text">Write a title or a description (one is enough).</p>}
            </div>

            <div>
              <span className="label">Image <span className="font-normal text-muted">(optional)</span></span>
              {image ? (
                <div className="flex items-center gap-3 rounded-xl border border-line p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt="" className="h-16 w-28 rounded-lg object-cover" />
                  <span className="min-w-0 flex-1 truncate text-xs text-muted">{image}</span>
                  <button onClick={() => setImage('')} aria-label="Remove image" className="flex size-10 items-center justify-center rounded-full text-danger hover:bg-danger-soft"><Trash2 size={16} /></button>
                </div>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="btn-outline min-h-12 shrink-0"><ImagePlus size={17} aria-hidden /> {uploading ? 'Uploading…' : 'Upload image'}</button>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void upload(e.target.files?.[0])} />
                  <label htmlFor="np-img" className="sr-only">Image URL</label>
                  <input id="np-img" className="input" placeholder="or paste an https image link" onBlur={(e) => e.target.value.trim() && setImage(e.target.value.trim())} />
                </div>
              )}
              <p className="mt-1 text-xs text-muted">Phones can only show images from a public https link. Images on localhost will not appear on a phone.</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="label">Priority</span>
                <Segmented<'high' | 'normal'> label="Priority" options={[['high', 'High (now)'], ['normal', 'Normal']]} value={priority} onChange={setPriority} />
                <p className="mt-1 text-xs text-muted">{priority === 'high' ? 'Wakes the phone and shows right away.' : 'Phone may delay it a little to save battery.'}</p>
              </div>
              <div>
                <label htmlFor="np-route" className="label">Opens on tap</label>
                <select id="np-route" className="input" value={route} onChange={(e) => setRoute(e.target.value)}>
                  {ROUTES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                {route === 'custom' && (
                  <input className="input mt-2" placeholder="/property/…  or  /search?city=kota" value={customRoute} onChange={(e) => setCustomRoute(e.target.value)} aria-label="Custom path" />
                )}
                {route === 'custom' && customRoute && !routeOk && <p className="mt-1 text-xs text-danger">Start with / (an app path).</p>}
              </div>
            </div>
          </section>
        </div>

        {/* preview + send */}
        <aside className="flex flex-col gap-4 xl:sticky xl:top-24 xl:self-start">
          <p className="section-label">Preview</p>
          <PhonePreview title={title.trim()} body={body.trim()} image={image} />
          {result && <p role="status" className={cx('rounded-xl p-3 text-sm', result.ok ? 'bg-ok-tint text-ok-text' : 'bg-danger-tint text-danger')}>{result.text}</p>}
          <button
            className="btn-primary min-h-[54px]"
            disabled={!canSend}
            onClick={() => (mode === 'broadcast' ? setConfirm(true) : void send())}
          >
            <Send size={17} aria-hidden /> {busy ? 'Sending…' : mode === 'broadcast' ? 'Send broadcast' : `Send to ${picked.length || ''} ${picked.length === 1 ? 'person' : 'people'}`}
          </button>
        </aside>
      </div>

      <TestToken />

      <section className="card p-5">
        <h2 className="mb-3 font-display text-lg font-bold">Sent from here</h2>
        {!history ? (
          <Spinner />
        ) : history.length === 0 ? (
          <p className="text-sm text-muted">Nothing sent yet.</p>
        ) : (
          <ul className="flex flex-col">
            {history.map((h) => (
              <li key={h.id} className="flex items-start gap-3 border-t border-hair py-3 first:border-0">
                <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl', h.audience === 'users' ? 'bg-teal-tint text-teal' : 'bg-saffron-tint text-saffron-text')}>
                  {h.audience === 'users' ? <Bell size={18} aria-hidden /> : <Megaphone size={18} aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{h.title || h.body}</p>
                  {h.title && h.body && <p className="truncate text-[13px] text-muted">{h.body}</p>}
                  <p className="text-xs text-muted">
                    {h.audience === 'all' ? 'All users' : h.audience === 'groups' ? h.groups.map((g) => GROUPS.find(([id]) => id === g)?.[1] ?? g).join(', ') : `${h.users} chosen`} · {h.priority} · {timeAgo(h.createdAt)}
                    {h.imageUrl && ' · image'}
                  </p>
                </div>
                <span className="shrink-0 text-right text-xs">
                  <b className="text-ok-text">{h.sent}</b> sent{h.failed > 0 && <> · <b className="text-danger">{h.failed}</b> failed</>}
                  <span className="block text-muted">{h.users} {h.users === 1 ? 'person' : 'people'} · {h.devices} {h.devices === 1 ? 'phone' : 'phones'}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={confirm} onClose={() => setConfirm(false)} labelledBy="np-confirm" variant="center">
        <div className="flex flex-col items-center gap-4 p-6 pt-8 text-center">
          <IconBadge icon={Megaphone} tone="saffron" />
          <div>
            <h2 id="np-confirm" className="font-display text-[22px] font-bold">Send to {reach?.users ?? '…'} people?</h2>
            <p className="mt-1.5 text-sm text-muted">This goes to {reach?.devices ?? 0} phones right away and can not be taken back.</p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2.5">
            <button className="btn-outline min-h-[50px]" onClick={() => setConfirm(false)}>Cancel</button>
            <button className="btn-primary min-h-[50px]" onClick={() => void send()}>Send now</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
