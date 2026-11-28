import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Property } from './property.entity';

/** One row per viewer per property per day, so refreshes don't inflate view counts. */
@Entity('property_views')
@Unique(['propertyId', 'viewerKey', 'viewDate'])
export class PropertyView {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  propertyId!: string;

  @ManyToOne(() => Property, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'propertyId' })
  property?: Property;

  /** "u:<userId>" for logged-in users, otherwise "a:<sha256(ip+ua)>" */
  @Column({ type: 'varchar', length: 80 })
  viewerKey!: string;

  @Column({ type: 'date' })
  viewDate!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
