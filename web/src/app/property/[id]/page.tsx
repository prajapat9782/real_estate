import { Check, ChevronLeft, ClipboardList, ExternalLink, FileText, Map as MapIcon, MapPin, ShieldAlert, Tag } from 'lucide-react';
import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Gallery } from '@/components/Gallery';
import { PropertyActions, ViewTracker } from '@/components/PropertyActions';
import { Pill } from '@/components/ui';
import { ApiError, serverGet } from '@/lib/api';
import { AMENITY_LABEL, CATEGORY_LABEL, REQUIREMENTS, cityName, formatPrice, priceSuffix, SELLER_LABEL, shortSpecs } from '@/lib/format';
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
  const t = await getT();
  const p = await load((await params).id);
  const isPg = p.category === 'pg' || p.category === 'hostel';

  const facts = (
    [
      p.sharing ? [String(p.sharing), t(p.sharing === 1 ? 'single room' : 'per room')] : null,
      p.bhk ? [String(p.bhk), 'BHK'] : null,
      p.genderPreference !== 'any' ? [t(p.genderPreference === 'male' ? 'Boys' : 'Girls'), t('only')] : null,
      isPg ? [t(p.foodIncluded ? 'Yes' : 'No'), t('food')] : null,
      p.gateClosingTime ? [p.gateClosingTime, t('gate closes')] : null,
      p.areaSqft ? [String(p.areaSqft), t('sq ft')] : null,
      p.furnishing ? [t(p.furnishing === 'fully' ? 'Full' : p.furnishing === 'semi' ? 'Semi' : 'No'), t('furnished')] : null,
    ].filter(Boolean) as [string, string][]
  ).slice(0, 4);

  const rows: [string, string | null][] = [
    [t('Type'), t(p.listingType === 'rent' ? '{type} for rent' : '{type} for sale', { type: t(CATEGORY_LABEL[p.category]) })],
    [t('Available from'), p.availableFrom],
    [t('Lock-in'), p.lockInMonths ? t('{n} months', { n: p.lockInMonths }) : null],
    [t('Notice period'), p.noticePeriodDays ? t('{n} days', { n: p.noticePeriodDays }) : null],
    [t('Bathrooms'), p.bathrooms ? String(p.bathrooms) : null],
    [t('Floor'), p.floor !== null ? `${p.floor}${p.totalFloors ? ` / ${p.totalFloors}` : ''}` : null],
    ['RERA', p.reraNumber],
    [t('Posted by'), t(SELLER_LABEL[p.postedAs] ?? p.postedAs)],
  ];

  return (
    <div className="flex flex-col gap-5">
      <Link href="/search" className="-ml-2 flex min-h-10 w-fit items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted hover:text-midnight">
        <ChevronLeft size={18} aria-hidden /> {t('Back to search')}
      </Link>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-7">
          <Gallery images={p.images} title={p.title} seed={p.listingNo} />

          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {p.sellerVerified && <Pill tone="teal"><Check size={14} strokeWidth={2.2} aria-hidden />{t('Verified')}</Pill>}
              {p.noBrokerage && <Pill tone="green">{t('No brokerage')}</Pill>}
              <Pill>#{p.listingNo}</Pill>
            </div>
            <h1 className="font-display text-[26px] leading-tight font-bold md:text-[32px]">{p.title}</h1>
            <div className="flex flex-wrap items-center gap-2 text-[15px] text-muted">
              <MapPin size={17} aria-hidden />
              {p.locality}, {cityName(p.city, t)}
              {p.address && <span className="text-faint">· {p.address}</span>}
              <ViewTracker p={p} />
            </div>
          </div>

          {facts.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {facts.map(([v, l]) => (
                <div key={l} className="flex flex-col items-center gap-1 rounded-[14px] border border-line px-2 py-3.5 text-center">
                  <span className="font-display text-lg font-bold">{v}</span>
                  <span className="text-xs font-medium text-muted">{l}</span>
                </div>
              ))}
            </div>
          )}

          {p.amenities.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-base font-semibold">{t('What you get')}</h2>
              <div className="flex flex-wrap gap-2">
                {p.amenities.map((a) => (
                  <span key={a} className="flex items-center gap-1.5 rounded-[10px] bg-ground px-3 py-2 text-sm text-ink-2">
                    <Check size={15} className="text-teal" aria-hidden /> {t(AMENITY_LABEL[a] ?? a)}
                  </span>
                ))}
              </div>
            </section>
          )}

          {p.tags?.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-base font-semibold">{t('Highlights')}</h2>
              <div className="flex flex-wrap gap-2">
                {p.tags.map((tag) => (
                  <span key={tag} className="flex items-center gap-1.5 rounded-full border border-teal-line bg-teal-soft px-3 py-1.5 text-sm font-medium text-teal-deep">
                    <Tag size={14} aria-hidden /> {t(tag)}
                  </span>
                ))}
              </div>
            </section>
          )}

          {(p.requirements?.length > 0 || p.requirementsNote) && (
            <section className="flex flex-col gap-3 rounded-2xl border border-line p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-[10px] bg-saffron-tint text-saffron-text"><ClipboardList size={18} aria-hidden /></span>
                <div>
                  <h2 className="text-base font-semibold">{t("Owner's requirements")}</h2>
                  <p className="text-xs text-muted">{t('Keep these ready before your visit')}</p>
                </div>
              </div>
              {(['docs', 'rules'] as const).map((g) => {
                const list = REQUIREMENTS.filter((r) => r.group === g && p.requirements.includes(r.id));
                if (!list.length) return null;
                return (
                  <div key={g}>
                    <p className="section-label mb-1.5">{t(g === 'docs' ? 'Documents' : 'House rules')}</p>
                    <ul className="grid gap-1.5 sm:grid-cols-2">
                      {list.map((r) => (
                        <li key={r.id} className="flex items-center gap-2 text-sm text-ink-2">
                          {g === 'docs' ? <FileText size={15} className="shrink-0 text-teal" aria-hidden /> : <Check size={15} className="shrink-0 text-teal" aria-hidden />}
                          {t(r.label)}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              {p.requirementsNote && <p className="rounded-xl bg-ground p-3 text-sm text-ink-2">{p.requirementsNote}</p>}
            </section>
          )}

          {p.description && (
            <section className="flex flex-col gap-2">
              <h2 className="text-base font-semibold">{t('About')}</h2>
              <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-2">{p.description}</p>
            </section>
          )}

          <section>
            <h2 className="mb-1 text-base font-semibold">{t('Details')}</h2>
            <dl>
              {rows
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="flex min-h-11 items-center justify-between border-b border-hair text-sm">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-semibold capitalize">{v}</dd>
                  </div>
                ))}
            </dl>
          </section>

          <a href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-teal-tint p-4 hover:bg-[#dcefeb]">
            <MapIcon size={20} className="text-teal" aria-hidden />
            <span className="flex-1 text-sm font-semibold text-teal-deep">{p.nearbyLandmarks.length ? t('Near {place}', { place: p.nearbyLandmarks.join(', ') }) : t('See on map')}</span>
            <ExternalLink size={17} className="text-teal-dark" aria-hidden />
          </a>

          <div className="flex items-start gap-3 rounded-[14px] bg-saffron-tint p-3.5 text-[13px] text-saffron-deep">
            <ShieldAlert size={19} className="shrink-0 text-saffron-text" aria-hidden />
            {t('Visit before paying anything. Our team never asks for money on a call.')}
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <PropertyActions p={p} />
        </aside>
      </div>
    </div>
  );
}
