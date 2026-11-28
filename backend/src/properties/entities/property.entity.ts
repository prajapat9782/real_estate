import {
  Column,
  CreateDateColumn,
  Entity,
  Generated,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Point } from 'geojson';
import {
  Furnishing,
  GenderPreference,
  ListingType,
  PriceUnit,
  PropertyCategory,
  PropertyStatus,
  Role,
} from '../../common/enums';
import { User } from '../../users/user.entity';
import { PropertyImage } from './property-image.entity';

const bigintToNumber = {
  to: (v?: number | null) => v,
  from: (v?: string | null) => (v === null || v === undefined ? null : Number(v)),
};

@Entity('properties')
@Index(['status', 'city', 'listingType'])
@Index(['status', 'price'])
export class Property {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Short human friendly number shown to users and support team, e.g. "#1023". */
  @Column({ unique: true })
  @Generated('increment')
  listingNo!: number;

  @Index()
  @Column({ type: 'uuid' })
  ownerId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  /** Which seller role was used to post (owner / broker / pg_owner / builder). */
  @Column({ type: 'enum', enum: Role })
  postedAs!: Role;

  @Column({ type: 'enum', enum: PropertyStatus, default: PropertyStatus.PENDING })
  status!: PropertyStatus;

  @Column({ type: 'varchar', length: 300, nullable: true })
  rejectionReason!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  approvedAt!: Date | null;

  // ----- Basic -----
  @Column({ type: 'enum', enum: ListingType })
  listingType!: ListingType;

  @Column({ type: 'enum', enum: PropertyCategory })
  category!: PropertyCategory;

  @Column({ type: 'varchar', length: 150 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  // ----- Location -----
  @Column({ type: 'varchar', length: 60 })
  city!: string;

  @Column({ type: 'varchar', length: 100 })
  locality!: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  address!: string | null;

  @Index({ spatial: true })
  @Column({ type: 'geography', spatialFeatureType: 'Point', srid: 4326 })
  location!: Point;

  /** e.g. ["Allen Samyak", "Kota Junction"] */
  @Column({ type: 'text', array: true, default: '{}' })
  nearbyLandmarks!: string[];

  // ----- Price -----
  /** In rupees */
  @Column({ type: 'bigint', transformer: bigintToNumber })
  price!: number;

  @Column({ type: 'enum', enum: PriceUnit })
  priceUnit!: PriceUnit;

  @Column({ type: 'bigint', default: 0, transformer: bigintToNumber })
  deposit!: number;

  /** 0 = no brokerage */
  @Column({ type: 'bigint', default: 0, transformer: bigintToNumber })
  brokerage!: number;

  @Column({ default: false })
  priceNegotiable!: boolean;

  // ----- Details -----
  @Column({ type: 'smallint', nullable: true })
  bhk!: number | null;

  @Column({ type: 'smallint', nullable: true })
  bathrooms!: number | null;

  @Column({ type: 'int', nullable: true })
  areaSqft!: number | null;

  @Column({ type: 'smallint', nullable: true })
  floor!: number | null;

  @Column({ type: 'smallint', nullable: true })
  totalFloors!: number | null;

  @Column({ type: 'enum', enum: Furnishing, nullable: true })
  furnishing!: Furnishing | null;

  @Column({ type: 'text', array: true, default: '{}' })
  amenities!: string[];

  @Column({ type: 'date', nullable: true })
  availableFrom!: string | null;

  // ----- Rent / PG specific -----
  @Column({ type: 'enum', enum: GenderPreference, default: GenderPreference.ANY })
  genderPreference!: GenderPreference;

  @Column({ default: false })
  foodIncluded!: boolean;

  /** Persons per room (PG / hostel). */
  @Column({ type: 'smallint', nullable: true })
  sharing!: number | null;

  @Column({ type: 'smallint', nullable: true })
  totalBeds!: number | null;

  /** e.g. "22:00" */
  @Column({ type: 'varchar', length: 10, nullable: true })
  gateClosingTime!: string | null;

  @Column({ type: 'smallint', nullable: true })
  lockInMonths!: number | null;

  @Column({ type: 'smallint', nullable: true })
  noticePeriodDays!: number | null;

  // ----- Builder -----
  @Column({ type: 'varchar', length: 60, nullable: true })
  reraNumber!: string | null;

  // ----- Counters (seller analytics) -----
  @Column({ type: 'int', default: 0 })
  viewsCount!: number;

  @Column({ type: 'int', default: 0 })
  savesCount!: number;

  @Column({ type: 'int', default: 0 })
  enquiriesCount!: number;

  @OneToMany(() => PropertyImage, (img) => img.property)
  images?: PropertyImage[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
