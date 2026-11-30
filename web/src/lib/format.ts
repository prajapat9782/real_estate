import type { T } from './i18n';
import type { Category, Property, PropertyStatus, Role } from './types';

const same: T = (x, v) => (v ? x.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m)) : x);

/** ₹ 8,500 · ₹ 12.5 L · ₹ 1.2 Cr */
export function formatPrice(n: number): string {
  if (n >= 1_00_00_000) return `₹${trim(n / 1_00_00_000)} Cr`;
  if (n >= 1_00_000) return `₹${trim(n / 1_00_000)} L`;
  return `₹${n.toLocaleString('en-IN')}`;
}
const trim = (x: number) => x.toFixed(2).replace(/\.?0+$/, '');

export function priceSuffix(p: Pick<Property, 'priceUnit'>, t: T = same): string {
  return p.priceUnit === 'per_month' ? t('/month') : p.priceUnit === 'per_bed_month' ? t('/bed/month') : '';
}

export const CATEGORY_LABEL: Record<Category, string> = {
  flat: 'Flat',
  house: 'House',
  room: 'Room',
  pg: 'PG',
  hostel: 'Hostel',
  plot: 'Plot',
  commercial: 'Commercial',
};

export const SELLER_LABEL: Partial<Record<Role, string>> = {
  owner: 'Owner',
  broker: 'Broker',
  pg_owner: 'PG / Hostel owner',
  builder: 'Builder',
};

export const STATUS_STYLE: Record<PropertyStatus, { label: string; cls: string }> = {
  pending: { label: 'In review', cls: 'bg-saffron-tint text-saffron-text' },
  active: { label: 'Live', cls: 'bg-ok-tint text-ok-text' },
  rejected: { label: 'Needs changes', cls: 'bg-danger-tint text-danger' },
  paused: { label: 'Paused', cls: 'bg-fill text-ink-2' },
  rented: { label: 'Rented', cls: 'bg-fill text-ink-2' },
  sold: { label: 'Sold', cls: 'bg-fill text-ink-2' },
};

export const AMENITY_LABEL: Record<string, string> = {
  wifi: 'WiFi', ac: 'AC', cooler: 'Cooler', geyser: 'Geyser', parking: 'Parking',
  power_backup: 'Power backup', lift: 'Lift', cctv: 'CCTV', security_guard: 'Security guard',
  warden: 'Warden', laundry: 'Laundry', housekeeping: 'Housekeeping', ro_water: 'RO water',
  study_table: 'Study table', wardrobe: 'Wardrobe', fridge: 'Fridge', tv: 'TV',
  washing_machine: 'Washing machine', gym: 'Gym', attached_bathroom: 'Attached bathroom',
  balcony: 'Balcony', kitchen: 'Kitchen',
};

export function cityName(slug: string, t: T = same) {
  return t(slug.charAt(0).toUpperCase() + slug.slice(1));
}

export function shortSpecs(p: Property, t: T = same): string[] {
  const s: string[] = [];
  if (p.bhk) s.push(`${p.bhk} BHK`);
  if (p.sharing) s.push(p.sharing === 1 ? t('Single room') : t('{n} sharing', { n: p.sharing }));
  if (p.furnishing) s.push(t(p.furnishing === 'fully' ? 'Furnished' : p.furnishing === 'semi' ? 'Semi-furnished' : 'Unfurnished'));
  if (p.genderPreference !== 'any') s.push(t(p.genderPreference === 'male' ? 'Boys' : 'Girls'));
  if (p.foodIncluded) s.push(t('Food included'));
  if (p.areaSqft) s.push(t('{n} sq ft', { n: p.areaSqft }));
  return s;
}

/** "/bed", "/month" or "" for compact price labels. */
export function shortSuffix(unit: Property['priceUnit'], t: T = same): string {
  return unit === 'per_month' ? t('/month') : unit === 'per_bed_month' ? t('/bed') : '';
}

/** ₹8.5k style label for map pins and chips. */
export function shortPrice(n: number): string {
  const t = (x: number) => x.toFixed(1).replace(/\.0$/, '');
  if (n >= 1_00_00_000) return `₹${t(n / 1_00_00_000)}Cr`;
  if (n >= 1_00_000) return `₹${t(n / 1_00_000)}L`;
  if (n >= 1000) return `₹${t(n / 1000)}k`;
  return `₹${n}`;
}

export function formatKm(km: number, t: T = same): string {
  return km < 1 ? t('{n} m', { n: Math.round(km * 1000) }) : t('{n} km', { n: km.toFixed(1) });
}

/** Straight-line distance in km (haversine). */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

export function timeAgo(iso: string, t: T = same): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return t('Just now');
  if (mins < 60) return t('{n} min ago', { n: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t('{n} hr ago', { n: hrs });
  const days = Math.floor(hrs / 24);
  if (days === 1) return t('Yesterday');
  if (days < 7) return t('{n} days ago', { n: days });
  return new Date(iso).toLocaleDateString(t('en-IN'), { day: 'numeric', month: 'short' });
}

/** +919876543210 → +91 98765 43210 */
export function prettyPhone(phone: string): string {
  const d = phone.replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : phone;
}

export function initials(name: string | null, phone: string): string {
  const n = (name ?? '').trim();
  if (!n) return phone.slice(-2);
  const parts = n.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!parts.length) return phone.slice(-2);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Owner's requirements: documents to bring and house rules. */
export const REQUIREMENTS: { id: string; label: string; group: 'docs' | 'rules' }[] = [
  { id: 'id_proof', label: 'ID proof (Aadhaar)', group: 'docs' },
  { id: 'college_id', label: 'College / coaching ID', group: 'docs' },
  { id: 'police_verification', label: 'Police verification', group: 'docs' },
  { id: 'local_guardian', label: 'Local guardian details', group: 'docs' },
  { id: 'parents_visit', label: 'Parents must visit once', group: 'docs' },
  { id: 'rent_agreement', label: 'Rent agreement', group: 'docs' },
  { id: 'passport_photos', label: 'Passport size photos', group: 'docs' },
  { id: 'advance_rent', label: 'Advance rent', group: 'docs' },
  { id: 'veg_only', label: 'Veg food only', group: 'rules' },
  { id: 'no_smoking', label: 'No smoking', group: 'rules' },
  { id: 'no_alcohol', label: 'No alcohol', group: 'rules' },
  { id: 'no_night_visitors', label: 'No visitors at night', group: 'rules' },
  { id: 'students_only', label: 'Students only', group: 'rules' },
  { id: 'working_only', label: 'Working people only', group: 'rules' },
  { id: 'family_only', label: 'Family only', group: 'rules' },
];
export const REQUIREMENT_LABEL: Record<string, string> = Object.fromEntries(REQUIREMENTS.map((r) => [r.id, r.label]));

/** Short chips for "what we understood from your search". */
export function understoodChips(u: import('./types').Understood | undefined, t: T = same): string[] {
  if (!u) return [];
  const out: string[] = [];
  if (u.listingType) out.push(t(u.listingType === 'rent' ? 'Rent' : 'Buy'));
  u.categories?.forEach((c) => out.push(t(CATEGORY_LABEL[c as Category] ?? c)));
  u.bhk?.forEach((b) => out.push(`${b} BHK`));
  if (u.gender) out.push(t(u.gender === 'male' ? 'Boys' : 'Girls'));
  if (u.city) out.push(cityName(u.city, t));
  if (u.maxPrice) out.push(t('Up to {price}', { price: formatPrice(u.maxPrice) }));
  if (u.minPrice) out.push(t('From {price}', { price: formatPrice(u.minPrice) }));
  if (u.foodIncluded) out.push(t('Food included'));
  if (u.furnishing) out.push(t(u.furnishing === 'fully' ? 'Furnished' : u.furnishing === 'semi' ? 'Semi-furnished' : 'Unfurnished'));
  u.amenities?.forEach((a) => out.push(t(AMENITY_LABEL[a] ?? a)));
  if (u.noBrokerage) out.push(t('No brokerage'));
  if (u.ownerOnly) out.push(t('Direct owner'));
  if (u.verifiedOnly) out.push(t('Verified'));
  if (u.sort === 'price_asc') out.push(t('Cheapest first'));
  u.words?.forEach((w) => out.push(`“${w}”`));
  return out;
}

/** Message shown above results when the exact search found nothing. */
export const RELAXED_NOTE: Record<string, string> = {
  some_words: 'No exact match. Showing places that match some of your words.',
  without_words: 'No exact match for your words. Showing places with your filters.',
  fewer_filters: 'No exact match. Showing similar places with fewer filters.',
  wider_area: 'Nothing that close. Showing places a little further away.',
  higher_budget: 'Nothing in your budget yet. Showing the closest prices.',
  other_types: 'No exact match. Showing other types of places nearby.',
  any_in_city: 'No exact match. Showing what is available in this city.',
};

/** "boys PG with food, up to ₹9,000" in the chosen language. */
export function demandText(d: import('./types').DemandItem, t: T = same): string {
  const what = d.category ? t(CATEGORY_LABEL[d.category as Category] ?? d.category) : t(d.listingType === 'sale' ? 'Property to buy' : 'Place on rent');
  const who = d.gender ? `${t(d.gender === 'male' ? 'Boys' : 'Girls')} ` : '';
  const food = d.food ? ` · ${t('Food included')}` : '';
  const budget = d.budget ? ` · ${t('Up to {price}', { price: formatPrice(d.budget) })}` : '';
  return `${who}${what}${food}${budget}`;
}

/** Add property link already filled in for this demand. */
export function demandPrefill(d: import('./types').DemandItem): string {
  const q = new URLSearchParams({ city: d.city, listingType: d.listingType });
  if (d.locality) q.set('locality', d.locality);
  if (d.category) q.set('category', d.category);
  if (d.gender) q.set('gender', d.gender);
  if (d.food) q.set('food', 'true');
  return `/seller/new?${q}`;
}
