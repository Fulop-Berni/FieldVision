import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { FieldInputStereo70 } from '../field-geometry/field-input-stereo70.entity';
import { FieldHistoryEntry } from './field-history.entity';

@Entity('field')
export class Field {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  @Column({ name: 'crop_type', type: 'varchar', length: 80 })
  cropType: string;

  @Column({ name: 'crop_key', type: 'varchar', length: 32 })
  cropKey: string;

  @Column({
    name: 'size_ha',
    type: 'numeric',
    precision: 10,
    scale: 2,
    default: 0,
  })
  sizeHa: string;

  @Column({ type: 'varchar', length: 32, default: 'Aktív' })
  status: string;

  @Column({
    name: 'harvest_window',
    type: 'varchar',
    length: 80,
    nullable: true,
  })
  harvestWindow: string | null;

  @Column({ name: 'farm_name', type: 'varchar', length: 120, nullable: true })
  farmName: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  owner: string | null;

  @Column({
    name: 'season_title',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  seasonTitle: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  planting: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  harvest: string | null;

  @Column({ name: 'yield_est', type: 'varchar', length: 80, nullable: true })
  yieldEst: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  growth: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  soil: string | null;

  @Column({ name: 'last_sample', type: 'varchar', length: 80, nullable: true })
  lastSample: string | null;

  @Column({ name: 'weather_note', type: 'text', nullable: true })
  weatherNote: string | null;

  @Column({ name: 'soil_note', type: 'text', nullable: true })
  soilNote: string | null;

  /** Tenant scope: the owner this field belongs to (NULL = legacy/shared). */
  @Index()
  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  ownerId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @OneToOne(() => FieldInputStereo70, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'geometry_input_id' })
  geometry: FieldInputStereo70 | null;

  @OneToMany(() => FieldHistoryEntry, (h) => h.field, { cascade: ['remove'] })
  history?: FieldHistoryEntry[];
}
