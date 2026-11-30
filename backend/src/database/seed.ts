/**
 * Local test data: 1 admin, 1 support user, 3 sellers, ~10 approved listings across launch cities.
 * Safe to run again (skips if sample sellers already exist). Never run on production.
 *
 *   npm run seed
 */
import 'dotenv/config';
import { mkdir, writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';
import sharp from 'sharp';
import {
  Furnishing,
  GenderPreference,
  ListingType,
  PriceUnit,
  PropertyCategory,
  PropertyStatus,
  Role,
} from '../common/enums';
import { normalizeIndianPhone } from '../common/phone';
import { SellerArea } from '../demand/demand.entity';
import { Property } from '../properties/entities/property.entity';
import { PropertyImage } from '../properties/entities/property-image.entity';
import { User } from '../users/user.entity';
import dataSource from './data-source';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed in production');
  process.exit(1);
}

type Sample = Partial<Property> & { lat: number; lng: number; seller: 'owner' | 'pg' | 'broker' };

const SAMPLES: Sample[] = [
  { seller: 'pg', city: 'kota', locality: 'Talwandi', lat: 25.1405, lng: 75.8427, listingType: ListingType.RENT, category: PropertyCategory.PG, title: 'Boys PG near coaching area, 2 sharing with food', price: 8500, priceUnit: PriceUnit.PER_BED_MONTH, deposit: 5000, sharing: 2, totalBeds: 40, foodIncluded: true, genderPreference: GenderPreference.MALE, furnishing: Furnishing.FULLY, gateClosingTime: '22:00', amenities: ['wifi', 'cooler', 'ro_water', 'study_table', 'cctv', 'warden', 'laundry'], nearbyLandmarks: ['Talwandi Circle'], tags: ['Near Allen Samyak', 'Biometric entry', 'Tiffin available'], requirements: ['id_proof', 'college_id', 'local_guardian', 'police_verification', 'no_smoking'], requirementsNote: 'Parents must share a local guardian contact in Kota.' },
  { seller: 'pg', city: 'kota', locality: 'Landmark City', lat: 25.0876, lng: 75.8131, listingType: ListingType.RENT, category: PropertyCategory.HOSTEL, title: 'Girls hostel in Landmark City, single and double rooms', price: 11000, priceUnit: PriceUnit.PER_BED_MONTH, deposit: 10000, sharing: 1, totalBeds: 60, foodIncluded: true, genderPreference: GenderPreference.FEMALE, furnishing: Furnishing.FULLY, gateClosingTime: '21:30', amenities: ['wifi', 'ac', 'cctv', 'warden', 'housekeeping', 'attached_bathroom', 'security_guard'], nearbyLandmarks: ['Coral Park'], tags: ['Girls only floor', 'Near Allen Sankalp', '24x7 water'], requirements: ['id_proof', 'college_id', 'local_guardian', 'parents_visit', 'no_night_visitors'] },
  { seller: 'owner', city: 'kota', locality: 'Rajeev Gandhi Nagar', lat: 25.1287, lng: 75.8467, listingType: ListingType.RENT, category: PropertyCategory.ROOM, title: 'Single room with attached bathroom for students', price: 5500, priceUnit: PriceUnit.PER_MONTH, deposit: 5500, furnishing: Furnishing.SEMI, genderPreference: GenderPreference.ANY, amenities: ['geyser', 'attached_bathroom', 'study_table'], lockInMonths: 3, noticePeriodDays: 30, tags: ['Separate entry', 'Owner lives here'], requirements: ['id_proof', 'rent_agreement', 'students_only'] },
  { seller: 'owner', city: 'jaipur', locality: 'Malviya Nagar', lat: 26.8549, lng: 75.8243, listingType: ListingType.RENT, category: PropertyCategory.FLAT, title: '2 BHK semi-furnished flat near Malviya Nagar market', price: 16000, priceUnit: PriceUnit.PER_MONTH, deposit: 32000, bhk: 2, bathrooms: 2, areaSqft: 1050, floor: 2, totalFloors: 4, furnishing: Furnishing.SEMI, amenities: ['parking', 'power_backup', 'ro_water', 'balcony', 'kitchen'], lockInMonths: 11, noticePeriodDays: 30 },
  { seller: 'broker', city: 'jaipur', locality: 'Jagatpura', lat: 26.8285, lng: 75.8609, listingType: ListingType.RENT, category: PropertyCategory.FLAT, title: '1 BHK fully furnished flat for working professionals', price: 12000, priceUnit: PriceUnit.PER_MONTH, deposit: 24000, brokerage: 6000, bhk: 1, bathrooms: 1, areaSqft: 600, furnishing: Furnishing.FULLY, amenities: ['ac', 'wifi', 'fridge', 'washing_machine', 'lift', 'parking'] },
  { seller: 'broker', city: 'jaipur', locality: 'Vaishali Nagar', lat: 26.9116, lng: 75.7434, listingType: ListingType.SALE, category: PropertyCategory.HOUSE, title: '3 BHK independent house for sale in Vaishali Nagar', price: 9500000, priceUnit: PriceUnit.TOTAL, brokerage: 95000, bhk: 3, bathrooms: 3, areaSqft: 1800, furnishing: Furnishing.UNFURNISHED, amenities: ['parking', 'balcony', 'kitchen'], priceNegotiable: true },
  { seller: 'pg', city: 'sikar', locality: 'Piprali Road', lat: 27.6191, lng: 75.1554, listingType: ListingType.RENT, category: PropertyCategory.PG, title: 'Budget boys PG on Piprali Road, 3 sharing', price: 4500, priceUnit: PriceUnit.PER_BED_MONTH, deposit: 2000, sharing: 3, totalBeds: 30, foodIncluded: true, genderPreference: GenderPreference.MALE, furnishing: Furnishing.SEMI, gateClosingTime: '22:30', amenities: ['cooler', 'ro_water', 'study_table'] },
  { seller: 'owner', city: 'ajmer', locality: 'Vaishali Nagar', lat: 26.4691, lng: 74.6273, listingType: ListingType.RENT, category: PropertyCategory.ROOM, title: 'Furnished room for girl students near colleges', price: 6000, priceUnit: PriceUnit.PER_MONTH, deposit: 6000, furnishing: Furnishing.FULLY, genderPreference: GenderPreference.FEMALE, amenities: ['wifi', 'geyser', 'wardrobe', 'study_table'] },
  { seller: 'pg', city: 'delhi', locality: 'Mukherjee Nagar', lat: 28.7056, lng: 77.2131, listingType: ListingType.RENT, category: PropertyCategory.PG, title: 'PG for UPSC aspirants in Mukherjee Nagar, single room', price: 14000, priceUnit: PriceUnit.PER_BED_MONTH, deposit: 14000, sharing: 1, totalBeds: 25, foodIncluded: true, genderPreference: GenderPreference.ANY, furnishing: Furnishing.FULLY, amenities: ['wifi', 'ac', 'study_table', 'housekeeping', 'power_backup'], nearbyLandmarks: ['Batra Cinema'], tags: ['Near Vajiram & Ravi', 'Near metro', 'Quiet area'], requirements: ['id_proof', 'police_verification', 'advance_rent'] },
  { seller: 'broker', city: 'delhi', locality: 'Laxmi Nagar', lat: 28.6304, lng: 77.2777, listingType: ListingType.RENT, category: PropertyCategory.FLAT, title: '1 RK near Laxmi Nagar metro station', price: 9000, priceUnit: PriceUnit.PER_MONTH, deposit: 18000, brokerage: 4500, bhk: 1, bathrooms: 1, areaSqft: 300, furnishing: Furnishing.SEMI, amenities: ['geyser', 'kitchen'], nearbyLandmarks: ['Laxmi Nagar Metro'] },
];

const COLORS = ['#2563eb', '#16a34a', '#db2777', '#ea580c', '#7c3aed', '#0891b2'];

/** Generates a simple placeholder photo so lists and detail pages have something to show. */
async function placeholder(text: string, color: string, size: number): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${Math.round(size * 0.75)}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#111827"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <text x="50%" y="50%" font-family="sans-serif" font-size="${Math.round(size / 18)}" fill="white" text-anchor="middle">${text}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 70 }).toBuffer();
}

async function upsertUser(phone: string, name: string, roles: Role[], verified = false) {
  const repo = dataSource.getRepository(User);
  const normalized = normalizeIndianPhone(phone);
  let u = await repo.findOne({ where: { phone: normalized } });
  if (!u) u = repo.create({ phone: normalized });
  u.name = u.name ?? name;
  u.roles = [...new Set([...(u.roles ?? []), ...roles])];
  u.isSellerVerified = u.isSellerVerified || verified;
  u.phoneVerifiedAt ??= new Date();
  return repo.save(u);
}

async function main() {
  await dataSource.initialize();
  const uploadDir = resolve(process.env.UPLOAD_DIR ?? './uploads');

  const admin = await upsertUser(process.env.ADMIN_PHONE ?? '9999999999', 'Admin', [Role.ADMIN]);
  await upsertUser('9000000001', 'Support Team', [Role.SUPPORT]);
  console.log(`Admin: ${admin.phone}  (login with OTP ${process.env.OTP_BYPASS_CODE ?? '123456'} when OTP_BYPASS=true)`);

  const sellers = {
    owner: await upsertUser('9000000002', 'Ramesh (Owner)', [Role.OWNER], true),
    pg: await upsertUser('9000000003', 'Shree PG & Hostels', [Role.PG_OWNER], true),
    broker: await upsertUser('9000000004', 'City Homes Realty', [Role.BROKER]),
  };
  await upsertUser('9000000005', 'Test Buyer', [Role.BUYER]);

  // Where each sample seller works (they get "people are looking in your area" messages)
  const areas = dataSource.getRepository(SellerArea);
  await areas
    .createQueryBuilder()
    .insert()
    .values([
      { userId: sellers.owner.id, city: 'kota', locality: 'Rajeev Gandhi Nagar' },
      { userId: sellers.owner.id, city: 'jaipur', locality: 'Malviya Nagar' },
      { userId: sellers.pg.id, city: 'kota', locality: '' },
      { userId: sellers.pg.id, city: 'sikar', locality: '' },
      { userId: sellers.broker.id, city: 'jaipur', locality: '' },
      { userId: sellers.broker.id, city: 'delhi', locality: 'Laxmi Nagar' },
    ])
    .orIgnore()
    .execute();

  const props = dataSource.getRepository(Property);
  if ((await props.count({ where: { ownerId: sellers.owner.id } })) > 0) {
    console.log('Sample listings already exist, skipping.');
    return;
  }

  const imgRepo = dataSource.getRepository(PropertyImage);
  for (const [i, s] of SAMPLES.entries()) {
    const { lat, lng, seller, ...rest } = s;
    const owner = sellers[seller];
    const p = await props.save(
      props.create({
        ...rest,
        ownerId: owner.id,
        postedAs: owner.roles.find((r) => r !== Role.BUYER)!,
        location: { type: 'Point', coordinates: [lng, lat] },
        // Leave the last one pending so the admin approval queue has something
        status: i === SAMPLES.length - 1 ? PropertyStatus.PENDING : PropertyStatus.ACTIVE,
        approvedAt: i === SAMPLES.length - 1 ? null : new Date(Date.now() - i * 3600_000),
        availableFrom: new Date().toISOString().slice(0, 10),
        description: `${rest.title}. Sample listing for local testing.`,
      }),
    );

    for (let n = 0; n < 3; n++) {
      const key = `properties/${p.id}/seed-${n}.webp`;
      const thumbKey = `properties/${p.id}/seed-${n}_thumb.webp`;
      const color = COLORS[(i + n) % COLORS.length];
      const label = `${rest.locality} · Photo ${n + 1}`;
      for (const [k, size] of [[key, 1200], [thumbKey, 480]] as const) {
        const full = resolve(uploadDir, k);
        await mkdir(dirname(full), { recursive: true });
        await writeFile(full, await placeholder(label, color, size));
      }
      await imgRepo.save(imgRepo.create({ propertyId: p.id, key, thumbKey, sortOrder: n }));
    }
    console.log(`  #${p.listingNo} ${p.status.padEnd(7)} ${p.city}/${p.locality} — ${p.title}`);
  }
  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => dataSource.destroy());
