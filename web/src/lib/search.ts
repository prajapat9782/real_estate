export type Mode = 'rent' | 'pg' | 'buy';

/** Home's Rent / PG / Buy switch as search query params. */
export function modeQuery(mode: Mode): Record<string, string> {
  return mode === 'buy' ? { listingType: 'sale' } : mode === 'pg' ? { listingType: 'rent', categories: 'pg,hostel' } : { listingType: 'rent' };
}

/** Query params the search page understands (also sent to the API, except `near`, which is just the label). */
export const SEARCH_PARAMS = [
  'listingType', 'categories', 'city', 'locality', 'q', 'minPrice', 'maxPrice', 'bhk', 'furnishing', 'gender',
  'foodIncluded', 'noBrokerage', 'ownerOnly', 'verifiedOnly', 'availableBy', 'lat', 'lng', 'radiusKm', 'sort', 'page',
] as const;

/** How many filters are switched on (for the "Filters · 3" button). */
export function activeFilterCount(sp: URLSearchParams): number {
  return ['categories', 'maxPrice', 'gender', 'furnishing', 'foodIncluded', 'noBrokerage', 'verifiedOnly', 'lat', 'bhk'].filter((k) => sp.get(k)).length;
}
