import type { Category, Property, PropertyStatus, Role } from './types';

/** ₹ 8,500 · ₹ 12.5 L · ₹ 1.2 Cr */
export function formatPrice(n: number): string {
  if (n >= 1_00_00_000) return `₹${trim(n / 1_00_00_000)} Cr`;
  if (n >= 1_00_000) return `₹${trim(n / 1_00_000)} L`;
  return `₹${n.toLocaleString('en-IN')}`;
}
const trim = (x: number) => x.toFixed(2).replace(/\.?0+$/, '');

export function priceSuffix(p: Pick<Property, 'priceUnit'>): string {
  return p.priceUnit === 'per_month' ? '/month' : p.priceUnit === 'per_bed_month' ? '/bed/month' : '';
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
  pending: { label: 'Under review', cls: 'bg-amber-100 text-amber-800' },
  active: { label: 'Live', cls: 'bg-green-100 text-green-800' },
  rejected: { label: 'Needs changes', cls: 'bg-red-100 text-red-800' },
  paused: { label: 'Paused', cls: 'bg-gray-200 text-gray-700' },
  rented: { label: 'Rented', cls: 'bg-blue-100 text-blue-800' },
  sold: { label: 'Sold', cls: 'bg-blue-100 text-blue-800' },
};

export const AMENITY_LABEL: Record<string, string> = {
  wifi: 'WiFi', ac: 'AC', cooler: 'Cooler', geyser: 'Geyser', parking: 'Parking',
  power_backup: 'Power backup', lift: 'Lift', cctv: 'CCTV', security_guard: 'Security guard',
  warden: 'Warden', laundry: 'Laundry', housekeeping: 'Housekeeping', ro_water: 'RO water',
  study_table: 'Study table', wardrobe: 'Wardrobe', fridge: 'Fridge', tv: 'TV',
  washing_machine: 'Washing machine', gym: 'Gym', attached_bathroom: 'Attached bathroom',
  balcony: 'Balcony', kitchen: 'Kitchen',
};

export function cityName(slug: string) {
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

export function shortSpecs(p: Property): string[] {
  const s: string[] = [];
  if (p.bhk) s.push(`${p.bhk} BHK`);
  if (p.sharing) s.push(p.sharing === 1 ? 'Single room' : `${p.sharing} sharing`);
  if (p.furnishing) s.push(p.furnishing === 'fully' ? 'Furnished' : p.furnishing === 'semi' ? 'Semi-furnished' : 'Unfurnished');
  if (p.genderPreference !== 'any') s.push(p.genderPreference === 'male' ? 'Boys' : 'Girls');
  if (p.foodIncluded) s.push('Food included');
  if (p.areaSqft) s.push(`${p.areaSqft} sq ft`);
  return s;
}
