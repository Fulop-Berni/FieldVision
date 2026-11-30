import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Field } from './field.entity';

@Entity('field_history')
export class FieldHistoryEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Field, (f) => f.history, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'field_id' })
  field: Field;

  @Column({ type: 'varchar', length: 32 })
  season: string;

  @Column({ type: 'varchar', length: 80 })
  crop: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @CreateDateColumn({ name: 'recorded_at', type: 'timestamptz' })
  recordedAt: Date;
}
