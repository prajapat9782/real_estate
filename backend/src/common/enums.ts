export enum Role {
  BUYER = 'buyer',
  OWNER = 'owner',
  BROKER = 'broker',
  PG_OWNER = 'pg_owner',
  BUILDER = 'builder',
  SUPPORT = 'support',
  ADMIN = 'admin',
}

/** Roles that are allowed to post listings. */
export const SELLER_ROLES: Role[] = [
  Role.OWNER,
  Role.BROKER,
  Role.PG_OWNER,
  Role.BUILDER,
];

export type SellerRole = Role.OWNER | Role.BROKER | Role.PG_OWNER | Role.BUILDER;

export enum ListingType {
  RENT = 'rent',
  SALE = 'sale',
}

export enum PropertyCategory {
  FLAT = 'flat',
  HOUSE = 'house',
  ROOM = 'room',
  PG = 'pg',
  HOSTEL = 'hostel',
  PLOT = 'plot',
  COMMERCIAL = 'commercial',
}

export enum PropertyStatus {
  /** Waiting for admin approval */
  PENDING = 'pending',
  /** Approved and visible to buyers */
  ACTIVE = 'active',
  REJECTED = 'rejected',
  /** Temporarily hidden by the seller */
  PAUSED = 'paused',
  RENTED = 'rented',
  SOLD = 'sold',
}

export enum Furnishing {
  UNFURNISHED = 'unfurnished',
  SEMI = 'semi',
  FULLY = 'fully',
}

export enum GenderPreference {
  ANY = 'any',
  MALE = 'male',
  FEMALE = 'female',
}

export enum PriceUnit {
  PER_MONTH = 'per_month',
  PER_BED_MONTH = 'per_bed_month',
  TOTAL = 'total',
}

export enum EnquiryStatus {
  NEW = 'new',
  CONTACTED = 'contacted',
  VISIT_SCHEDULED = 'visit_scheduled',
  CLOSED = 'closed',
}

export enum EnquiryChannel {
  CALL = 'call',
  WHATSAPP = 'whatsapp',
  FORM = 'form',
}

export enum DevicePlatform {
  ANDROID = 'android',
  IOS = 'ios',
  WEB = 'web',
}
