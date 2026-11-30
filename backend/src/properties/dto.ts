import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsObject,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  Furnishing,
  GenderPreference,
  ListingType,
  PriceUnit,
  PropertyCategory,
  PropertyStatus,
  Role,
  SELLER_ROLES,
} from '../common/enums';
import { PaginationQuery } from '../common/pagination';
import { AMENITIES, CITIES, REQUIREMENTS } from '../meta/cities';

const CITY_SLUGS = CITIES.map((c) => c.slug);
const queryBool = ({ value }: { value: unknown }) =>
  value === undefined ? undefined : value === true || value === 'true' || value === '1';
const queryList = ({ value }: { value: unknown }) =>
  value === undefined ? undefined : Array.isArray(value) ? value : String(value).split(',').filter(Boolean);

export class CreatePropertyDto {
  @ApiPropertyOptional({
    enum: SELLER_ROLES,
    description: 'Which of your seller roles to post as. Optional if you have only one.',
  })
  @IsOptional()
  @IsIn(SELLER_ROLES)
  postedAs?: Role;

  @ApiProperty({ enum: ListingType }) @IsEnum(ListingType) listingType!: ListingType;
  @ApiProperty({ enum: PropertyCategory }) @IsEnum(PropertyCategory) category!: PropertyCategory;

  @ApiProperty({ example: 'Boys PG near Allen Samyak, 2 sharing with food' })
  @IsString() @Length(10, 150) title!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) description?: string;

  @ApiProperty({ enum: CITY_SLUGS, example: 'kota' }) @IsIn(CITY_SLUGS) city!: string;
  @ApiProperty({ example: 'Talwandi' }) @IsString() @Length(2, 100) locality!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) address?: string;
  @ApiProperty({ example: 25.1425 }) @IsLatitude() lat!: number;
  @ApiProperty({ example: 75.8435 }) @IsLongitude() lng!: number;

  @ApiPropertyOptional({ type: [String], example: ['Allen Samyak'] })
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) @MaxLength(80, { each: true })
  nearbyLandmarks?: string[];

  @ApiProperty({ example: 7500, description: 'Rupees' }) @IsInt() @Min(0) @Max(10_000_000_000) price!: number;
  @ApiProperty({ enum: PriceUnit }) @IsEnum(PriceUnit) priceUnit!: PriceUnit;
  @ApiPropertyOptional({ example: 7500 }) @IsOptional() @IsInt() @Min(0) deposit?: number;
  @ApiPropertyOptional({ example: 0, description: '0 = no brokerage' }) @IsOptional() @IsInt() @Min(0) brokerage?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() priceNegotiable?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(20) bhk?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(20) bathrooms?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) areaSqft?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(-2) @Max(200) floor?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(200) totalFloors?: number;
  @ApiPropertyOptional({ enum: Furnishing }) @IsOptional() @IsEnum(Furnishing) furnishing?: Furnishing;

  @ApiPropertyOptional({ type: [String], enum: AMENITIES })
  @IsOptional() @IsArray() @IsIn(AMENITIES as readonly string[], { each: true })
  amenities?: string[];

  @ApiPropertyOptional({ example: '2026-12-01' }) @IsOptional() @IsDateString() availableFrom?: string;

  @ApiPropertyOptional({ enum: GenderPreference }) @IsOptional() @IsEnum(GenderPreference) genderPreference?: GenderPreference;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() foodIncluded?: boolean;
  @ApiPropertyOptional({ description: 'Persons per room' }) @IsOptional() @IsInt() @Min(1) @Max(20) sharing?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(2000) totalBeds?: number;
  @ApiPropertyOptional({ example: '22:00' }) @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) gateClosingTime?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(120) lockInMonths?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(365) noticePeriodDays?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) reraNumber?: string;

  @ApiPropertyOptional({ type: [String], example: ['Near Allen', 'Separate entry'], description: 'Up to 10 short tags that help buyers find the listing' })
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) @Length(2, 30, { each: true })
  @Matches(/^[\p{L}\p{M}\p{N} &().,'\/+-]+$/u, { each: true, message: 'Tags can have letters, numbers and spaces only' })
  tags?: string[];

  @ApiPropertyOptional({ type: [String], enum: REQUIREMENTS, description: "Owner's requirements: documents and house rules" })
  @IsOptional() @IsArray() @IsIn(REQUIREMENTS as readonly string[], { each: true })
  requirements?: string[];

  @ApiPropertyOptional({ example: 'Local guardian must be in Kota' }) @IsOptional() @IsString() @MaxLength(300) requirementsNote?: string;
}

export class UpdatePropertyDto extends PartialType(OmitType(CreatePropertyDto, ['postedAs'] as const)) {}

/** Seller-controlled status changes. Approve / reject is admin only. */
export const SELLER_STATUS_CHANGES = [
  PropertyStatus.PAUSED,
  PropertyStatus.ACTIVE,
  PropertyStatus.RENTED,
  PropertyStatus.SOLD,
] as const;

export class ChangeStatusDto {
  @ApiProperty({
    enum: SELLER_STATUS_CHANGES,
    description: 'paused = hide for now; active = un-pause (only if it was approved before); rented / sold = deal done',
  })
  @IsIn(SELLER_STATUS_CHANGES)
  status!: (typeof SELLER_STATUS_CHANGES)[number];
}

export enum SearchSort {
  NEWEST = 'newest',
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
  DISTANCE = 'distance',
}

export class SearchPropertiesDto extends PaginationQuery {
  @ApiPropertyOptional({ enum: ListingType }) @IsOptional() @IsEnum(ListingType) listingType?: ListingType;

  @ApiPropertyOptional({ description: 'Comma separated, e.g. pg,hostel', example: 'pg,room' })
  @IsOptional() @Transform(queryList) @IsArray() @IsEnum(PropertyCategory, { each: true })
  categories?: PropertyCategory[];

  @ApiPropertyOptional({ enum: CITY_SLUGS }) @IsOptional() @IsIn(CITY_SLUGS) city?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) locality?: string;
  @ApiPropertyOptional({ description: 'Free text: title, locality, landmark' }) @IsOptional() @IsString() @MaxLength(100) q?: string;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) minPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPrice?: number;

  @ApiPropertyOptional({ description: 'Comma separated, e.g. 1,2' })
  @IsOptional() @Transform(({ value }) => queryList({ value })?.map(Number)) @IsArray() @IsInt({ each: true })
  bhk?: number[];

  @ApiPropertyOptional({ enum: Furnishing }) @IsOptional() @IsEnum(Furnishing) furnishing?: Furnishing;
  @ApiPropertyOptional({ enum: GenderPreference, description: 'male → shows male + any' })
  @IsOptional() @IsEnum(GenderPreference) gender?: GenderPreference;

  @ApiPropertyOptional() @IsOptional() @Transform(queryBool) @IsBoolean() foodIncluded?: boolean;
  @ApiPropertyOptional() @IsOptional() @Transform(queryBool) @IsBoolean() noBrokerage?: boolean;
  @ApiPropertyOptional({ description: 'Only owner-posted (no broker) listings' }) @IsOptional() @Transform(queryBool) @IsBoolean() ownerOnly?: boolean;
  @ApiPropertyOptional({ description: 'Only listings from sellers verified by the team' }) @IsOptional() @Transform(queryBool) @IsBoolean() verifiedOnly?: boolean;
  @ApiPropertyOptional({ description: 'Available on or before this date' }) @IsOptional() @IsDateString() availableBy?: string;

  @ApiPropertyOptional({ description: 'Centre for distance search (e.g. a coaching institute)' })
  @IsOptional() @Type(() => Number) @IsLatitude() lat?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsLongitude() lng?: number;
  @ApiPropertyOptional({ default: 5 }) @IsOptional() @Type(() => Number) @IsNumber() @Min(0.1) @Max(50) radiusKm?: number;

  @ApiPropertyOptional({ enum: SearchSort, default: SearchSort.NEWEST }) @IsOptional() @IsEnum(SearchSort) sort?: SearchSort;

  @ApiPropertyOptional({ description: 'Comma separated amenity ids, all must be present', example: 'wifi,ac' })
  @IsOptional() @Transform(queryList) @IsArray() @IsIn(AMENITIES as readonly string[], { each: true })
  amenities?: string[];

  @ApiPropertyOptional({ description: 'true = never relax the search and do not log it (used for live result counts)' })
  @IsOptional() @Transform(queryBool) @IsBoolean() exact?: boolean;
}

/** Search params an alert may keep. */
export const ALERT_PARAMS = [
  'q', 'listingType', 'categories', 'city', 'maxPrice', 'gender', 'foodIncluded', 'noBrokerage', 'lat', 'lng', 'radiusKm', 'near',
];

export class SaveSearchDto {
  @ApiProperty({ example: { q: 'boys pg talwandi', city: 'kota', maxPrice: '8000' }, description: 'Same params as GET /properties' })
  @IsObject() params!: Record<string, string>;

  @ApiProperty({ example: 'Boys PG in Talwandi under ₹8,000' }) @IsString() @Length(2, 120) label!: string;
}

export class MyListingsQuery extends PaginationQuery {
  @ApiPropertyOptional({ enum: PropertyStatus }) @IsOptional() @IsEnum(PropertyStatus) status?: PropertyStatus;
}
