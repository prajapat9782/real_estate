import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../users/user.entity';

/**
 * What a word in the search box means. Admins can add more from the admin panel.
 * kind → value examples:
 *   category → pg | hostel | room | flat | house | plot | commercial
 *   listing  → rent | sale
 *   gender   → male | female
 *   food     → true
 *   furnishing → fully | semi | unfurnished
 *   amenity  → wifi | ac | ...
 *   city     → kota | jaipur | ...
 *   flag     → noBrokerage | ownerOnly | verifiedOnly
 *   sort     → price_asc
 *   synonym  → the word to search instead (spelling / Hindi → English)
 *   stop     → ignore this word
 */
export const KEYWORD_KINDS = [
  'category', 'listing', 'gender', 'food', 'furnishing', 'amenity', 'city', 'flag', 'sort', 'synonym', 'stop',
] as const;
export type KeywordKind = (typeof KEYWORD_KINDS)[number];

@Entity('search_keywords')
export class SearchKeyword {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Lower case, may be several words ("paying guest"). */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 60 })
  keyword!: string;

  @Column({ type: 'varchar', length: 20 })
  kind!: KeywordKind;

  @Column({ type: 'varchar', length: 60 })
  value!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

/** One row per first-page search. Lets the team see what people look for and what found nothing. */
@Entity('search_logs')
@Index(['createdAt'])
export class SearchLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  query!: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  city!: string | null;

  @Column({ type: 'jsonb', default: {} })
  params!: Record<string, unknown>;

  /** Results for the exact search (before any relaxing). */
  @Column({ type: 'int' })
  resultCount!: number;

  /**
   * What the search meant, for area demand: city, locality, listingType, category, gender, maxPrice, food.
   * Filled from both the typed words and the filters.
   */
  @Column({ type: 'jsonb', default: {} })
  parsed!: Record<string, unknown>;

  /** Which relaxing step found results, if the exact search found none. */
  @Column({ type: 'varchar', length: 30, nullable: true })
  relaxed!: string | null;

  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  /** Guest searches: hashed device id (or IP + browser), so one person counts once. */
  @Column({ type: 'varchar', length: 40, nullable: true })
  visitorKey!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

/** "Tell me when something like this is listed." */
@Entity('saved_searches')
export class SavedSearch {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  /** Same query params as GET /properties (without page / sort). */
  @Column({ type: 'jsonb' })
  params!: Record<string, string>;

  @Column({ type: 'varchar', length: 120 })
  label!: string;

  @Column({ type: 'timestamptz', nullable: true })
  lastNotifiedAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
