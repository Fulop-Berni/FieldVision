import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Field } from '../field/field.entity';
import { EquipmentUtilization } from './equipment-utilization.entity';

export type EquipmentStatus = 'available' | 'in_use' | 'maintenance';

@Entity('equipment')
export class Equipment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 32, default: 'available' })
  status: EquipmentStatus;

  @Column({
    name: 'status_label',
    type: 'varchar',
    length: 64,
    default: 'Szabad',
  })
  statusLabel: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  specs: string | null;

  @ManyToOne(() => Field, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_field_id' })
  assignedField: Field | null;

  @Column({ type: 'text', nullable: true })
  alert: string | null;

  @Column({ name: 'image_url', type: 'varchar', length: 500, nullable: true })
  imageUrl: string | null;

  @Column({
    name: 'value_eur',
    type: 'numeric',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  valueEur: string | null;

  /** Tenant scope: the owner this equipment belongs to (NULL = legacy/shared). */
  @Index()
  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  ownerId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @OneToMany(() => EquipmentUtilization, (u) => u.equipment, {
    cascade: ['remove'],
  })
  utilization?: EquipmentUtilization[];
}
