// Mirrors the backend responses (see http://localhost:3000/docs).

export type Role = 'buyer' | 'owner' | 'broker' | 'pg_owner' | 'builder' | 'support' | 'admin';
export type ListingType = 'rent' | 'sale';
export type Category = 'flat' | 'house' | 'room' | 'pg' | 'hostel' | 'plot' | 'commercial';
export type PropertyStatus = 'pending' | 'active' | 'rejected' | 'paused' | 'rented' | 'sold';
export type Furnishing = 'unfurnished' | 'semi' | 'fully';
export type Gender = 'any' | 'male' | 'female';
export type PriceUnit = 'per_month' | 'per_bed_month' | 'total';
export type EnquiryStatus = 'new' | 'contacted' | 'visit_scheduled' | 'closed';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PropertyImage {
  id: string;
  url: string;
  thumbUrl: string;
}

export interface Property {
  id: string;
  listingNo: number;
  listingType: ListingType;
  category: Category;
  title: string;
  description: string | null;
  city: string;
  locality: string;
  address: string | null;
  lat: number;
  lng: number;
  nearbyLandmarks: string[];
  price: number;
  priceUnit: PriceUnit;
  deposit: number;
  brokerage: number;
  noBrokerage: boolean;
  priceNegotiable: boolean;
  bhk: number | null;
  bathrooms: number | null;
  areaSqft: number | null;
  floor: number | null;
  totalFloors: number | null;
  furnishing: Furnishing | null;
  amenities: string[];
  availableFrom: string | null;
  genderPreference: Gender;
  foodIncluded: boolean;
  sharing: number | null;
  totalBeds: number | null;
  gateClosingTime: string | null;
  lockInMonths: number | null;
  noticePeriodDays: number | null;
  reraNumber: string | null;
  tags: string[];
  requirements: string[];
  requirementsNote: string | null;
  postedAs: Role;
  sellerVerified: boolean;
  images: PropertyImage[];
  createdAt: string;
  updatedAt: string;
  isSaved?: boolean;
  distanceKm?: number;
  // Owner / admin only
  status?: PropertyStatus;
  rejectionReason?: string | null;
  approvedAt?: string | null;
  viewsCount?: number;
  savesCount?: number;
  enquiriesCount?: number;
}

export interface Profile {
  id: string;
  phone: string;
  name: string | null;
  email: string | null;
  roles: Role[];
  isSeller: boolean;
  isSellerVerified: boolean;
  createdAt: string;
  isBlocked?: boolean;
  lastLoginAt?: string | null;
}

export interface City {
  slug: string;
  name: string;
  nameHi: string;
  state: string;
  lat: number;
  lng: number;
  localities: string[];
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface PropertyStats {
  id: string;
  status: PropertyStatus;
  totals: { views: number; saves: number; enquiries: number };
  last30Days: { day: string; views: number }[];
}

export interface AdminEnquiry {
  id: string;
  status: EnquiryStatus;
  channel: 'call' | 'whatsapp' | 'form';
  message: string | null;
  supportNotes: string | null;
  createdAt: string;
  buyer: { id: string; name: string | null; phone: string } | null;
  property: { id: string; listingNo: number; title: string; city: string; locality: string } | null;
}

export interface Enquiry {
  id: string;
  status: EnquiryStatus;
  channel: 'call' | 'whatsapp' | 'form';
  message: string | null;
  createdAt: string;
  property: { id: string; listingNo: number; title: string; locality: string } | null;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, string>;
  read: boolean;
  createdAt: string;
}

export interface SupportInfo {
  phone: string;
  whatsapp: string;
}

/** What the search box understood from the typed words. */
export interface Understood {
  categories?: string[];
  listingType?: 'rent' | 'sale';
  gender?: 'male' | 'female';
  foodIncluded?: boolean;
  furnishing?: string;
  amenities?: string[];
  city?: string;
  bhk?: number[];
  minPrice?: number;
  maxPrice?: number;
  noBrokerage?: boolean;
  ownerOnly?: boolean;
  verifiedOnly?: boolean;
  sort?: string;
  words: string[];
}

export type Relaxed = 'some_words' | 'without_words' | 'fewer_filters' | 'wider_area' | 'higher_budget' | 'other_types' | 'any_in_city';

export interface SearchResult extends Paginated<Property> {
  understood?: Understood;
  relaxed: Relaxed | null;
}

export interface Suggestion {
  text: string;
  kind: 'locality' | 'landmark' | 'popular' | 'tag';
  city?: string;
}

export interface SearchAlert {
  id: string;
  label: string;
  params: Record<string, string>;
  createdAt: string;
  lastNotifiedAt: string | null;
}

export interface SellerAreaItem {
  city: string;
  /** '' = whole city */
  locality: string;
}

/** "N people are looking for X in this area" */
export interface DemandItem {
  key: string;
  city: string;
  locality: string;
  listingType: string;
  category: string;
  gender: string;
  people: number;
  searches: number;
  alerts: number;
  budget: number | null;
  food: boolean;
  lastAt: string;
  examples: string[];
  liveListings: number;
  sellersInArea?: number;
  toldThisWeek?: number;
}
