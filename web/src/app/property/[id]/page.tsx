import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Gallery } from '@/components/Gallery';
import { PropertyActions } from '@/components/PropertyActions';
import { ApiError, serverGet } from '@/lib/api';
import {
  AMENITY_LABEL,
  CATEGORY_LABEL,
  cityName,
  formatPrice,
  priceSuffix,
  SELLER_LABEL,
  shortSpecs,
} from '@/lib/format';
import type { Property } from '@/lib/types';

async function load(id: string): Promise<Property> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  try {
    return await serverGet<Property>(`/properties/${id}`, 60);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await load((await params).id);
  return {
    title: `${p.title} in ${p.locality}, ${cityName(p.city)}`,
    description: `${CATEGORY_LABEL[p.category]} for ${p.listingType} at ${formatPrice(p.price)}${priceSuffix(p)}. ${shortSpecs(p).join(', ')}`,
    openGraph: { images: p.images[0] ? [p.images[0].url] : [] },
  };
}

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await load((await params).id);

  const facts: [string, string | number | null | undefined][] = [
    ['Type', `${CATEGORY_LABEL[p.category]} for ${p.listingType === 'rent' ? 'rent' : 'sale'}`],
    ['BHK', p.bhk],
    ['Sharing', p.sharing ? (p.sharing === 1 ? 'Single' : `${p.sharing} per room`) : null],
    ['Total beds', p.totalBeds],
    ['Bathrooms', p.bathrooms],
    ['Area', p.areaSqft ? `${p.areaSqft} sq ft` : null],
    ['Floor', p.floor !== null ? `${p.floor}${p.totalFloors ? ` of ${p.totalFloors}` : ''}` : null],
    ['Furnishing', p.furnishing],
    ['For', p.genderPreference === 'any' ? 'Anyone' : p.genderPreference === 'male' ? 'Boys / Men' : 'Girls / Women'],
    ['Food', p.category === 'pg' || p.category === 'hostel' ? (p.foodIncluded ? 'Included' : 'Not included') : null],
    ['Gate closes', p.gateClosingTime],
    ['Available from', p.availableFrom],
    ['Lock-in', p.lockInMonths ? `${p.lockInMonths} months` : null],
    ['Notice period', p.noticePeriodDays ? `${p.noticePeriodDays} days` : null],
    ['RERA', p.reraNumber],
    ['Posted by', SELLER_LABEL[p.postedAs] ?? p.postedAs],
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <Gallery images={p.images} title={p.title} />

        <div>
          <p className="text-xs text-gray-500">Listing #{p.listingNo}</p>
          <h1 className="text-2xl font-bold">{p.title}</h1>
          <p className="mt-1 text-gray-600">
            {p.locality}, {cityName(p.city)}
            {p.address && <span className="text-gray-400"> · {p.address}</span>}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {p.sellerVerified && <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">✓ Verified seller</span>}
            {p.noBrokerage && <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">No brokerage</span>}
            {shortSpecs(p).map((s) => <span key={s} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">{s}</span>)}
          </div>
        </div>

        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Details</h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            {facts.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-gray-500">{k}</dt>
                <dd className="font-medium capitalize">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        {p.amenities.length > 0 && (
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Amenities</h2>
            <div className="flex flex-wrap gap-2">
              {p.amenities.map((a) => <span key={a} className="rounded-lg border border-gray-200 px-3 py-1 text-sm">{AMENITY_LABEL[a] ?? a}</span>)}
            </div>
          </section>
        )}

        {p.description && (
          <section className="card p-5">
            <h2 className="mb-2 font-semibold">About this property</h2>
            <p className="whitespace-pre-line text-sm text-gray-700">{p.description}</p>
          </section>
        )}

        <section className="card overflow-hidden">
          <div className="p-5 pb-3">
            <h2 className="font-semibold">Location</h2>
            {p.nearbyLandmarks.length > 0 && <p className="text-sm text-gray-600">Near {p.nearbyLandmarks.join(', ')}</p>}
          </div>
          <iframe
            title="Map"
            className="h-64 w-full border-0"
            loading="lazy"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${p.lng - 0.01},${p.lat - 0.006},${p.lng + 0.01},${p.lat + 0.006}&marker=${p.lat},${p.lng}`}
          />
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="card p-5">
          <p className="text-2xl font-bold">
            {formatPrice(p.price)}
            <span className="text-base font-normal text-gray-500">{priceSuffix(p)}</span>
          </p>
          <div className="mt-1 space-y-0.5 text-sm text-gray-600">
            {p.deposit > 0 && <p>Deposit: {formatPrice(p.deposit)}</p>}
            <p>Brokerage: {p.brokerage > 0 ? formatPrice(p.brokerage) : 'None'}</p>
            {p.priceNegotiable && <p>Price negotiable</p>}
          </div>
          <div className="mt-4">
            <PropertyActions propertyId={p.id} />
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <b>Stay safe:</b> visit the property before paying anything. Our support team will never ask for payment over a call.
        </div>
      </aside>
    </div>
  );
}
