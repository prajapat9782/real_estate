import { StorageService } from '../storage/storage.service';
import { Property } from './entities/property.entity';
import { PropertyImage } from './entities/property-image.entity';

export function mapImages(storage: StorageService, images: PropertyImage[] = []) {
  return [...images]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((i) => ({ id: i.id, url: storage.url(i.key), thumbUrl: storage.url(i.thumbKey) }));
}

interface MapOptions {
  /** Owner / admin view: include status, counters and review info. */
  privateView?: boolean;
  isSaved?: boolean;
  distanceKm?: number | null;
}

/**
 * What the apps receive. The seller's phone / identity is never sent to buyers:
 * every enquiry goes through the support team.
 */
export function mapProperty(storage: StorageService, p: Property, opts: MapOptions = {}) {
  const [lng, lat] = p.location.coordinates;
  const base = {
    id: p.id,
    listingNo: p.listingNo,
    listingType: p.listingType,
    category: p.category,
    title: p.title,
    description: p.description,
    city: p.city,
    locality: p.locality,
    address: p.address,
    lat,
    lng,
    nearbyLandmarks: p.nearbyLandmarks,
    price: p.price,
    priceUnit: p.priceUnit,
    deposit: p.deposit,
    brokerage: p.brokerage,
    noBrokerage: p.brokerage === 0,
    priceNegotiable: p.priceNegotiable,
    bhk: p.bhk,
    bathrooms: p.bathrooms,
    areaSqft: p.areaSqft,
    floor: p.floor,
    totalFloors: p.totalFloors,
    furnishing: p.furnishing,
    amenities: p.amenities,
    availableFrom: p.availableFrom,
    genderPreference: p.genderPreference,
    foodIncluded: p.foodIncluded,
    sharing: p.sharing,
    totalBeds: p.totalBeds,
    gateClosingTime: p.gateClosingTime,
    lockInMonths: p.lockInMonths,
    noticePeriodDays: p.noticePeriodDays,
    reraNumber: p.reraNumber,
    tags: p.tags ?? [],
    requirements: p.requirements ?? [],
    requirementsNote: p.requirementsNote ?? null,
    postedAs: p.postedAs,
    sellerVerified: p.owner?.isSellerVerified ?? false,
    images: mapImages(storage, p.images),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    ...(opts.isSaved !== undefined ? { isSaved: opts.isSaved } : {}),
    ...(opts.distanceKm !== undefined && opts.distanceKm !== null
      ? { distanceKm: Math.round(opts.distanceKm * 10) / 10 }
      : {}),
  };

  if (!opts.privateView) return base;
  return {
    ...base,
    status: p.status,
    rejectionReason: p.rejectionReason,
    approvedAt: p.approvedAt,
    viewsCount: p.viewsCount,
    savesCount: p.savesCount,
    enquiriesCount: p.enquiriesCount,
  };
}
