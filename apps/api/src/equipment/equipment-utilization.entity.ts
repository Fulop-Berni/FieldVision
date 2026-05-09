import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Equipment } from './equipment.entity';

@Entity('equipment_utilization')
@Unique(['equipment', 'day'])
export class EquipmentUtilization {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Equipment, (e) => e.utilization, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'equipment_id' })
  equipment: Equipment;

  @Column({ type: 'date' })
  day: string;

  @Column({ type: 'numeric', precision: 6, scale: 2, default: 0 })
  hours: string;
}
