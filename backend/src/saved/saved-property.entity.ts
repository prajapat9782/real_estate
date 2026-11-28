import {
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Property } from '../properties/entities/property.entity';
import { User } from '../users/user.entity';

@Entity('saved_properties')
export class SavedProperty {
  @PrimaryColumn('uuid')
  userId!: string;

  @PrimaryColumn('uuid')
  propertyId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @ManyToOne(() => Property, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'propertyId' })
  property?: Property;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
