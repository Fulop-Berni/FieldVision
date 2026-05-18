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

export type UserRole = 'owner' | 'maintainer' | 'worker';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 160 })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 120 })
  passwordHash: string;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  @Column({ type: 'varchar', length: 16, default: 'owner' })
  role: UserRole;

  /**
   * For workers and maintainers — the owner whose data they see and act on.
   * Owners themselves have ownerId = null.
   */
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'owner_id' })
  ownerUser?: User | null;

  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  ownerId: string | null;

  @Column({ name: 'place_label', type: 'varchar', length: 160, nullable: true })
  placeLabel: string | null;

  @Column({
    name: 'place_lat',
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
  })
  placeLat: string | null;

  @Column({
    name: 'place_lng',
    type: 'numeric',
    precision: 9,
    scale: 6,
    nullable: true,
  })
  placeLng: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
