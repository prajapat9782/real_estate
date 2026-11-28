'use client';

import { Check, Heart, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAppData, useT } from '@/lib/app-data';
import { useAuth } from '@/lib/auth';
import { cityName, distanceKm, formatKm, formatPrice, shortSpecs, shortSuffix } from '@/lib/format';
import type { Property } from '@/lib/types';
import { Pill, PhotoPlaceholder } from './ui';

/** Listing card: photo with Verified / distance / save, then title, price, place and tags. */
export function PropertyCard({ p, onUnsave }: { p: Property; onUnsave?: () => void }) {
  const t = useT();
  const { user } = useAuth();
  const { coaching } = useAppData();
  const router = useRouter();
  const [saved, setSaved] = useState(!!p.isSaved);
  const img = p.images[0];
  const tags = [...(p.noBrokerage ? [t('No brokerage')] : []), ...shortSpecs(p, t)].slice(0, 3);
  const km = p.distanceKm ?? (coaching ? distanceKm(coaching.lat, coaching.lng, p.lat, p.lng) : undefined);

  const toggle = async () => {
    if (!user) return router.push(`/login?next=/property/${p.id}`);
    const was = saved;
    setSaved(!was);
    try {
      await api(`/saved/${p.id}`, { method: was ? 'DELETE' : 'PUT' });
      if (was) onUnsave?.();
    } catch {
      setSaved(was);
    }
  };

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-line bg-white transition hover:shadow-[0_12px_32px_rgba(17,24,39,0.08)]">
      <Link href={`/property/${p.id}`} className="block">
        <div className="relative aspect-[16/10] bg-fill">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img.thumbUrl} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]" loading="lazy" />
          ) : (
            <PhotoPlaceholder seed={p.listingNo} className="h-full w-full" />
          )}
          {p.sellerVerified && (
            <Pill tone="white" icon={Check} className="absolute top-3 left-3">
              {t('Verified')}
            </Pill>
          )}
          {km !== undefined && (
            <Pill tone="saffron" icon={MapPin} className="absolute bottom-3 left-3">
              {coaching && p.distanceKm === undefined ? t('{km} from {place}', { km: formatKm(km, t), place: coaching.name }) : t('{km} away', { km: formatKm(km, t) })}
            </Pill>
          )}
        </div>
        <div className="flex flex-col gap-1 px-4 pt-3.5 pb-4">
          <div className="flex items-baseline gap-2">
            <h3 className="min-w-0 flex-1 truncate text-base font-semibold">{p.title}</h3>
            <span className="shrink-0 font-display text-[17px] font-bold">
              {formatPrice(p.price)}
              <span className="font-sans text-xs font-normal text-muted">{shortSuffix(p.priceUnit, t)}</span>
            </span>
          </div>
          <p className="text-[13px] text-muted">
            {p.locality}, {cityName(p.city, t)}
          </p>
          {tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <Pill key={tag}>{tag}</Pill>
              ))}
            </div>
          )}
        </div>
      </Link>
      <button
        type="button"
        onClick={() => void toggle()}
        aria-pressed={saved}
        aria-label={t(saved ? 'Remove from saved' : 'Save')}
        className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(17,24,39,0.12)] transition hover:scale-105"
      >
        <Heart size={19} className={saved ? 'fill-midnight text-midnight' : 'text-midnight'} aria-hidden />
      </button>
    </article>
  );
}
