import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** History of notifications sent from the admin panel. */
@Entity('admin_broadcasts')
@Index(['createdAt'])
export class AdminBroadcast {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  sentBy!: string;

  /** all | groups | users */
  @Column({ type: 'varchar', length: 10 })
  audience!: string;

  @Column({ type: 'text', array: true, default: '{}' })
  groups!: string[];

  @Column({ type: 'varchar', length: 120, default: '' })
  title!: string;

  @Column({ type: 'varchar', length: 400, default: '' })
  body!: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  imageUrl!: string | null;

  @Column({ type: 'varchar', length: 10 })
  priority!: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  route!: string | null;

  @Column({ type: 'int' })
  users!: number;

  @Column({ type: 'int' })
  devices!: number;

  @Column({ type: 'int' })
  sent!: number;

  @Column({ type: 'int' })
  failed!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
