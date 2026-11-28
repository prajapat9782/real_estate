import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EnquiryChannel, EnquiryStatus } from '../common/enums';
import { Property } from '../properties/entities/property.entity';
import { User } from '../users/user.entity';

/** A buyer asked the support team about a property (call / WhatsApp / form). */
@Entity('enquiries')
@Index(['status', 'createdAt'])
export class Enquiry {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  propertyId!: string;

  @ManyToOne(() => Property, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'propertyId' })
  property?: Property;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'enum', enum: EnquiryChannel })
  channel!: EnquiryChannel;

  @Column({ type: 'varchar', length: 500, nullable: true })
  message!: string | null;

  @Column({ type: 'enum', enum: EnquiryStatus, default: EnquiryStatus.NEW })
  status!: EnquiryStatus;

  /** Internal notes by support team */
  @Column({ type: 'text', nullable: true })
  supportNotes!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
