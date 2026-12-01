// End-to-end check of the main flows against a running local API (needs OTP_BYPASS=true and `npm run seed`).
//   node scripts/smoke-test.mjs [http://localhost:3000]
import { strict as assert } from 'node:assert';
import sharp from 'sharp';

const BASE = (process.argv[2] ?? 'http://localhost:3000') + '/api/v1';
const OTP = process.env.OTP_BYPASS_CODE ?? '123456';
let passed = 0;

async function api(method, path, { token, body, form, expect = 200, headers: extra = {} } = {}) {
  const headers = { ...extra };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, { method, headers, body: form ?? (body ? JSON.stringify(body) : undefined) });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  assert.equal(res.status, expect, `${method} ${path} → ${res.status} ${text}`);
  return data;
}

function step(name) {
  passed++;
  console.log(`  ✓ ${name}`);
}

async function login(phone) {
  // If this phone asked for an OTP in the last OTP_RESEND_SECONDS (e.g. an earlier run), wait for the cooldown.
  for (let i = 0; ; i++) {
    const res = await fetch(BASE + '/auth/otp/request', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone }),
    });
    if (res.status === 200) break;
    assert.ok(res.status === 429 && i < 70, `OTP request failed: ${res.status}`);
    await new Promise((r) => setTimeout(r, 1000));
  }
  return api('POST', '/auth/otp/verify', { body: { phone, code: OTP } });
}

console.log(`Smoke test → ${BASE}`);

// ---------- Auth ----------
await api('POST', '/auth/otp/request', { body: { phone: '12345' }, expect: 400 });
step('invalid phone rejected');

const newPhone = `98${String(Date.now()).slice(-8)}`;
await api('POST', '/auth/otp/request', { body: { phone: newPhone } });
await api('POST', '/auth/otp/request', { body: { phone: newPhone }, expect: 429 });
step('resend cooldown works');
await api('POST', '/auth/otp/verify', { body: { phone: newPhone, code: '000000' }, expect: 401 });
step('wrong OTP rejected');
const buyerTokens = await api('POST', '/auth/otp/verify', { body: { phone: newPhone, code: OTP } });
assert.ok(buyerTokens.accessToken && buyerTokens.refreshToken);
step('new user login with OTP');

const refreshed = await api('POST', '/auth/refresh', { body: { refreshToken: buyerTokens.refreshToken } });
await api('POST', '/auth/refresh', { body: { refreshToken: buyerTokens.refreshToken }, expect: 401 });
await api('POST', '/auth/refresh', { body: { refreshToken: refreshed.refreshToken }, expect: 401 });
step('refresh token rotation + reuse detection (whole session revoked)');

const buyer = refreshed.accessToken; // access token itself is still valid until it expires
const me = await api('GET', '/users/me', { token: buyer });
assert.deepEqual(me.roles, ['buyer']);
await api('GET', '/users/me', { expect: 401 });
step('profile needs login; new user is buyer');

// ---------- Buyer search ----------
const kotaPg = await api('GET', '/properties?city=kota&listingType=rent&categories=pg,hostel');
assert.ok(kotaPg.total >= 2 && kotaPg.items.every((p) => p.city === 'kota' && ['pg', 'hostel'].includes(p.category)));
assert.ok(kotaPg.items[0].images.length > 0 && kotaPg.items[0].images[0].url.startsWith('http'));
assert.equal(kotaPg.items[0].status, undefined, 'buyers must not see private fields');
step(`search with filters (Kota PG/hostel: ${kotaPg.total})`);

const near = await api('GET', '/properties?lat=25.1405&lng=75.8427&radiusKm=3&sort=distance');
assert.ok(near.items.length >= 1 && near.items.every((p) => p.distanceKm <= 3));
assert.ok(near.items.every((p, i, a) => i === 0 || a[i - 1].distanceKm <= p.distanceKm));
step(`"near coaching" distance search (${near.items.map((p) => p.distanceKm + 'km').join(', ')})`);

const girls = await api('GET', '/properties?gender=female');
assert.ok(girls.items.every((p) => ['female', 'any'].includes(p.genderPreference)));
const noBroker = await api('GET', '/properties?noBrokerage=true');
assert.ok(noBroker.items.every((p) => p.brokerage === 0));
const cheap = await api('GET', '/properties?maxPrice=6000&sort=price_asc');
assert.ok(cheap.items.every((p, i, a) => p.price <= 6000 && (i === 0 || a[i - 1].price <= p.price)));
step('gender / no-brokerage / budget filters + price sort');

const pendingHidden = await api('GET', '/properties?city=delhi');
assert.ok(pendingHidden.items.every((p) => p.locality !== 'Laxmi Nagar'), 'pending listing must be hidden');
step('pending listings hidden from buyers');

// ---------- Save + enquiry ----------
const target = kotaPg.items[0];
await api('PUT', `/saved/${target.id}`, { token: buyer, expect: 204 });
await api('PUT', `/saved/${target.id}`, { token: buyer, expect: 204 }); // idempotent
const saved = await api('GET', '/saved', { token: buyer });
assert.equal(saved.total, 1);
const detail = await api('GET', `/properties/${target.id}`, { token: buyer });
assert.equal(detail.isSaved, true);
step('save for later (idempotent) + isSaved on detail');

const enq = await api('POST', '/enquiries', { token: buyer, body: { propertyId: target.id, channel: 'whatsapp' }, expect: 201 });
assert.ok(enq.whatsappUrl.startsWith('https://wa.me/') && enq.supportPhone);
const enq2 = await api('POST', '/enquiries', { token: buyer, body: { propertyId: target.id, channel: 'call' }, expect: 201 });
assert.equal(enq2.enquiryId, enq.enquiryId, 'repeat taps within an hour reuse the enquiry');
step('call / WhatsApp support creates one enquiry');

// ---------- Seller ----------
await api('POST', '/properties', { token: buyer, body: {}, expect: 403 });
step('buyer cannot post a listing');

await api('POST', '/users/me/seller-role', { token: buyer, body: { sellerType: 'owner' }, expect: 201 });
// Roles are read from the DB on each request, so the same token can post right away
const seller = buyer;
const created = await api('POST', '/properties', {
  token: seller,
  expect: 201,
  body: {
    listingType: 'rent', category: 'room', title: 'Smoke test room near Talwandi circle',
    city: 'kota', locality: 'Talwandi', lat: 25.141, lng: 75.843,
    price: 5000, priceUnit: 'per_month', deposit: 5000, furnishing: 'semi', amenities: ['wifi'],
    tags: ['Near Allen Samyak', '  separate   entry ', 'Separate Entry'],
    requirements: ['id_proof', 'local_guardian'], requirementsNote: 'Guardian must live in Kota',
  },
});
assert.equal(created.status, 'pending');
assert.deepEqual(created.tags, ['Near Allen Samyak', 'separate entry'], 'tags trimmed and de-duplicated');
assert.deepEqual(created.requirements, ['id_proof', 'local_guardian']);
await api('POST', '/properties', { token: seller, expect: 400, body: { ...created, requirements: ['bribe'] } });
step(`seller posts listing → pending (#${created.listingNo})`);

const jpeg = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#3366cc' } })
  .jpeg()
  .withMetadata({ exif: { IFD0: { Make: 'SmokeTestCam' } } })
  .toBuffer();
const form = new FormData();
form.append('images', new Blob([jpeg], { type: 'image/jpeg' }), 'room.jpg');
const imgs = await api('POST', `/properties/${created.id}/images`, { token: seller, form, expect: 201 });
assert.equal(imgs.length, 1);
const stored = Buffer.from(await (await fetch(imgs[0].url)).arrayBuffer());
const meta = await sharp(stored).metadata();
assert.equal(meta.format, 'webp');
assert.ok(meta.width <= 1600 && !meta.exif, 'resized and EXIF removed');
const badForm = new FormData();
badForm.append('images', new Blob([Buffer.from('not an image')], { type: 'text/plain' }), 'x.txt');
await api('POST', `/properties/${created.id}/images`, { token: seller, form: badForm, expect: 400 });
step(`image upload → webp ${meta.width}x${meta.height}, EXIF stripped; non-images rejected`);

await api('PATCH', `/properties/${created.id}/status`, { token: seller, body: { status: 'paused' }, expect: 400 });
step('cannot pause before approval');

// ---------- Admin ----------
const admin = (await login(process.env.ADMIN_PHONE ?? '9999999999')).accessToken;
// Someone else asks to be told about rooms like this one (before it is approved)
const alert = await api('POST', '/search/alerts', { token: admin, expect: 201, body: { label: 'Room near Allen', params: { q: 'room allen', city: 'kota', bogus: 'x' } } });
assert.equal(alert.params.bogus, undefined, 'unknown params dropped');
await api('GET', '/admin/properties', { token: seller, expect: 403 });
const queue = await api('GET', '/admin/properties?status=pending', { token: admin });
assert.ok(queue.items.some((p) => p.id === created.id && p.seller.phone));
await api('POST', `/admin/properties/${created.id}/reject`, { token: admin, body: { reason: 'Please add real photos' }, expect: 201 });
await api('PATCH', `/properties/${created.id}`, { token: seller, body: { description: 'Updated with more details' } });
const again = await api('GET', `/properties/${created.id}`, { token: seller });
assert.equal(again.status, 'pending');
await api('POST', `/admin/properties/${created.id}/approve`, { token: admin, expect: 201 });
step('admin queue → reject → seller edits → back to pending → approve');

const adminInbox = await api('GET', '/notifications', { token: admin });
assert.ok(adminInbox.items.some((n) => n.type === 'search_alert' && n.data.propertyId === created.id), 'alert fired on approval');
await api('DELETE', `/search/alerts/${alert.id}`, { token: admin, expect: 204 });
step('search alert notifies a matching buyer when a listing goes live');

const typed = await api('GET', `/properties?q=${encodeURIComponent('room talwndi wifi under 6k separate entry')}`);
assert.ok(typed.items.some((p) => p.id === created.id), 'typed search with spelling mistake and tag finds it');
assert.equal(typed.understood.maxPrice, 6000);
assert.deepEqual(typed.understood.categories, ['room']);
const byRule = await api('GET', `/properties?q=${encodeURIComponent('local guardian')}&city=kota`);
assert.ok(byRule.items.some((p) => p.id === created.id), "owner's requirements are searchable");
const relaxed = await api('GET', `/properties?q=${encodeURIComponent('room kota qwertyzz')}`);
assert.ok(relaxed.total > 0 && relaxed.relaxed, 'unknown word relaxes instead of empty');
const exact = await api('GET', `/properties?q=${encodeURIComponent('room kota qwertyzz')}&exact=true`);
assert.equal(exact.total, 0);
const sugg = await api('GET', '/search/suggest?q=tal&city=kota');
assert.ok(sugg.some((x) => x.text === 'Talwandi'));
const tags = await api('GET', '/search/tags?city=kota');
assert.ok(tags.suggested.includes('Near Allen Samyak') && tags.popular.includes('separate entry'));
step('smart search: Hinglish words, typo, tags, rules, relaxing, autocomplete, tag list');

await api('GET', '/admin/search/insights', { token: seller, expect: 403 });
const insights = await api('GET', '/admin/search/insights', { token: admin });
assert.ok(insights.searches > 0 && Array.isArray(insights.zeroResults));
const kw = await api('POST', '/admin/search/keywords', { token: admin, expect: 201, body: { keyword: 'Chhota Kamra', kind: 'category', value: 'room' } });
const viaNew = await api('GET', `/properties?q=${encodeURIComponent('chhota kamra')}&city=kota`);
assert.deepEqual(viaNew.understood.categories, ['room'], 'new admin keyword used right away');
await api('DELETE', `/admin/search/keywords/${kw.id}`, { token: admin, expect: 204 });
step('admin: search insights and keyword dictionary');

// ---------- Area demand ----------
await api('PUT', '/seller/areas', { token: seller, body: { areas: [{ city: 'kota', locality: 'talwandi' }, { city: 'kota', locality: 'Talwandi' }, { city: 'nowhere' }] }, expect: 400 });
const myAreas = await api('PUT', '/seller/areas', { token: seller, body: { areas: [{ city: 'kota', locality: 'talwandi' }, { city: 'kota', locality: 'Talwandi' }] } });
assert.deepEqual(myAreas, [{ city: 'kota', locality: 'Talwandi' }], 'areas cleaned: known spelling, no duplicates');
const wanted = encodeURIComponent('girls hostel talwandi under 2500');
const run = Date.now().toString(36);
// The same guest searching again counts once (device id; without it, IP + browser)
for (let i = 0; i < 3; i++) await api('GET', `/properties?q=${wanted}&city=kota`, { headers: { 'X-Device-Id': `smoke-${run}-a` } });
let here = await api('GET', '/seller/demand', { token: seller });
let d = here.items.find((x) => x.key === 'kota|talwandi|rent|hostel|female');
const before = d?.people ?? 0;
for (const dev of ['b', 'c']) await api('GET', `/properties?q=${wanted}&city=kota`, { headers: { 'X-Device-Id': `smoke-${run}-${dev}` } });
here = await api('GET', '/seller/demand', { token: seller });
d = here.items.find((x) => x.key === 'kota|talwandi|rent|hostel|female');
assert.equal(d.people, before + 2, 'one person per device, not per search');
assert.ok(d.people >= 3 && d.budget === 2500 && /girls hostel/.test(d.text), 'demand grouped by area');
await api('GET', '/admin/demand', { token: seller, expect: 403 });
const adminDemand = await api('GET', '/admin/demand', { token: admin });
assert.ok(adminDemand.find((x) => x.key === d.key)?.sellersInArea >= 1);
const first = await api('POST', '/admin/demand/send', { token: admin, body: { key: d.key }, expect: 201 });
assert.ok(first.sent >= 1);
const second = await api('POST', '/admin/demand/send', { token: admin, body: { key: d.key }, expect: 201 });
assert.equal(second.sent, 0, 'same demand never sent twice in a week');
await api('POST', '/admin/demand/run', { token: admin, expect: 201 });
const sellerInbox = await api('GET', '/notifications?limit=50', { token: seller });
const demandMsgs = sellerInbox.items.filter((n) => n.type === 'area_demand' && n.data.demandKey === d.key);
assert.equal(demandMsgs.length, 1, 'one message, even after the daily run');
assert.ok(demandMsgs[0].data.route.startsWith('/seller/new?city=kota&locality=Talwandi'));
step('area demand: seller areas, grouping, admin send, no repeats, daily run');

// ---------- Admin notifications (broadcast / single) ----------
await api('POST', '/admin/notifications/preview', { token: seller, body: { audience: 'all' }, expect: 403 });
const everyone = await api('POST', '/admin/notifications/preview', { token: admin, body: { audience: 'all' }, expect: 201 });
const sellersOnly = await api('POST', '/admin/notifications/preview', { token: admin, body: { audience: 'groups', groups: ['seller'] }, expect: 201 });
assert.ok(everyone.users > sellersOnly.users && sellersOnly.users >= 1);
await api('POST', '/admin/notifications/preview', { token: admin, body: { audience: 'groups', groups: [] }, expect: 400 });
const sellerId = (await api('GET', '/users/me', { token: seller })).id;
await api('POST', '/admin/notifications/send', { token: admin, body: { audience: 'users', userIds: [sellerId] }, expect: 400 }); // no title / description
const img = new FormData();
img.append('image', new Blob([jpeg], { type: 'image/jpeg' }), 'banner.jpg');
const uploaded = await api('POST', '/admin/notifications/image', { token: admin, form: img, expect: 201 });
assert.ok(uploaded.url.endsWith('.jpg'));
const single = await api('POST', '/admin/notifications/send', {
  token: admin, expect: 201,
  body: { audience: 'users', userIds: [sellerId], title: 'Smoke hello', imageUrl: uploaded.url, priority: 'normal', route: '/saved' },
});
assert.equal(single.users, 1);
const got = (await api('GET', '/notifications?limit=5', { token: seller })).items.find((n) => n.type === 'broadcast');
assert.ok(got && got.title === 'Smoke hello' && got.data.route === '/saved' && got.data.imageUrl === uploaded.url);
const hist = await api('GET', '/admin/notifications?limit=5', { token: admin });
assert.equal(hist.items[0].title, 'Smoke hello');
step('admin notifications: audience preview, image upload, send to one user, history');

const inbox = await api('GET', '/notifications', { token: seller });
assert.ok(inbox.items.some((n) => n.type === 'listing_rejected') && inbox.items.some((n) => n.type === 'listing_approved'));
assert.ok(inbox.unread >= 2);
await api('POST', '/notifications/read-all', { token: seller, expect: 204 });
assert.equal((await api('GET', '/notifications', { token: seller })).unread, 0);
step('in-app notifications saved for reject + approve; mark all read');

const verified = await api('GET', '/properties?verifiedOnly=true');
assert.ok(verified.total > 0 && verified.items.every((p) => p.sellerVerified));
step('verified-only filter');

// ---------- Seller analytics + status ----------
await api('GET', `/properties/${created.id}`); // reading the detail alone does not count
await api('POST', `/properties/${created.id}/view`, { expect: 204 }); // anonymous view
await api('POST', `/properties/${created.id}/view`, { expect: 204 }); // same viewer, same day → not counted again
await api('POST', `/properties/${created.id}/view`, { token: admin, expect: 204 }); // staff views don't count
await api('POST', `/properties/${created.id}/view`, { token: seller, expect: 204 }); // owner views don't count
const stats = await api('GET', `/properties/${created.id}/stats`, { token: seller });
assert.equal(stats.totals.views, 1);
assert.equal(stats.last30Days.length, 30);
step('views counted once per viewer per day; stats for last 30 days');

await api('PATCH', `/properties/${created.id}`, { token: seller, body: { price: 4800 } });
assert.equal((await api('GET', `/properties/${created.id}`, { token: seller })).status, 'active');
step('price change keeps listing live (no re-review)');

await api('PATCH', `/properties/${created.id}/status`, { token: seller, body: { status: 'paused' } });
await api('GET', `/properties/${created.id}`, { expect: 404 });
await api('PATCH', `/properties/${created.id}/status`, { token: seller, body: { status: 'active' } });
await api('PATCH', `/properties/${created.id}/status`, { token: seller, body: { status: 'sold' }, expect: 400 });
await api('PATCH', `/properties/${created.id}/status`, { token: seller, body: { status: 'rented' } });
const mine = await api('GET', '/properties/mine', { token: seller });
assert.equal(mine.items.find((p) => p.id === created.id).status, 'rented');
step('pause hides listing; un-pause; rent listing cannot be "sold"; mark rented');

const enquiries = await api('GET', '/admin/enquiries?status=new', { token: admin });
const e = enquiries.items.find((x) => x.id === enq.enquiryId);
assert.ok(e && e.buyer.phone);
await api('PATCH', `/admin/enquiries/${e.id}`, { token: admin, body: { status: 'contacted', supportNotes: 'Called, visit on Sunday' } });
const dash = await api('GET', '/admin/dashboard', { token: admin });
assert.ok(dash.users > 0 && dash.properties.active > 0);
step('support enquiry list + status update; admin dashboard');

// ---------- Cleanup ----------
await api('DELETE', `/properties/${created.id}`, { token: seller, expect: 204 });
await api('DELETE', '/users/me', { token: seller, expect: 204 });
await api('GET', '/users/me', { token: seller, expect: 401 });
step('delete listing + delete account');

console.log(`\nAll ${passed} checks passed.`);
