import Link from 'next/link';
import { CATEGORY_LABEL, cityName, formatPrice, priceSuffix, shortSpecs } from '@/lib/format';
import type { Property } from '@/lib/types';

export function PropertyCard({ p }: { p: Property }) {
  const img = p.images[0];
  return (
    <Link href={`/property/${p.id}`} className="card group flex flex-col overflow-hidden transition hover:shadow-md sm:flex-row">
      <div className="relative aspect-[4/3] w-full shrink-0 bg-gray-100 sm:w-64">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img.thumbUrl} alt={p.title} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-gray-400">No photo</div>
        )}
        <span className="absolute left-2 top-2 rounded bg-white/90 px-2 py-0.5 text-xs font-medium">
          {CATEGORY_LABEL[p.category]} · {p.listingType === 'rent' ? 'Rent' : 'Sale'}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug group-hover:text-brand-600">{p.title}</h3>
          <span className="shrink-0 text-xs text-gray-400">#{p.listingNo}</span>
        </div>
        <p className="text-sm text-gray-600">
          {p.locality}, {cityName(p.city)}
          {p.distanceKm !== undefined && <span className="ml-1 text-brand-600">· {p.distanceKm} km away</span>}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {shortSpecs(p).map((s) => (
            <span key={s} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{s}</span>
          ))}
        </div>
        <div className="mt-auto flex items-end justify-between pt-2">
          <div>
            <span className="text-lg font-bold">{formatPrice(p.price)}</span>
            <span className="text-sm text-gray-500">{priceSuffix(p)}</span>
            {p.deposit > 0 && <p className="text-xs text-gray-500">Deposit {formatPrice(p.deposit)}</p>}
          </div>
          <div className="flex flex-col items-end gap-1 text-xs">
            {p.noBrokerage && <span className="rounded bg-green-100 px-2 py-0.5 font-medium text-green-800">No brokerage</span>}
            {p.sellerVerified && <span className="rounded bg-blue-100 px-2 py-0.5 font-medium text-blue-800">✓ Verified</span>}
          </div>
        </div>
      </div>
    </Link>
  );
}
