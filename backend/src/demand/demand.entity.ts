import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { User } from '../users/user.entity';

/** Where a seller (owner, broker, PG owner, builder) works. locality '' = the whole city. */
@Entity('seller_areas')
@Unique(['userId', 'city', 'locality'])
export class SellerArea {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Index()
  @Column({ type: 'varchar', length: 60 })
  city!: string;

  @Column({ type: 'varchar', length: 100, default: '' })
  locality!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

/** One row per "people are looking for X in your area" message, so nobody gets the same demand twice. */
@Entity('demand_notifications')
@Index(['userId', 'sentAt'])
export class DemandNotification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  /** city|locality|listingType|category|gender */
  @Index()
  @Column({ type: 'varchar', length: 200 })
  demandKey!: string;

  /** People looking when it was sent. */
  @Column({ type: 'int' })
  people!: number;

  @Column({ type: 'varchar', length: 10 })
  sentBy!: 'auto' | 'admin';

  @CreateDateColumn({ type: 'timestamptz' })
  sentAt!: Date;
}
