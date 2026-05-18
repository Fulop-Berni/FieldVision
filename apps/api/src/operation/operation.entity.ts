import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../auth/user.entity';
import { Field } from '../field/field.entity';

export type OperationType =
  | 'sowing'
  | 'fertilizing'
  | 'irrigation'
  | 'harvesting'
  | 'pesticide';

export type OperationPriority = 'low' | 'med' | 'high';

@Entity('operation')
export class Operation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 160 })
  title: string;

  @Column({ type: 'varchar', length: 32 })
  type: OperationType;

  @Column({ name: 'type_label', type: 'varchar', length: 64 })
  typeLabel: string;

  @ManyToOne(() => Field, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'field_id' })
  field: Field | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  crop: string | null;

  @Column({ name: 'start_at', type: 'timestamptz' })
  startAt: Date;

  @Column({ name: 'end_at', type: 'timestamptz' })
  endAt: Date;

  @Column({
    name: 'machinery_ids',
    type: 'varchar',
    array: true,
    default: () => "'{}'",
  })
  machineryIds: string[];

  @Column({ type: 'varchar', length: 200, nullable: true })
  machinery: string | null;

  @Column({ name: 'status_note', type: 'varchar', length: 200, nullable: true })
  statusNote: string | null;

  @Column({ type: 'varchar', length: 16, nullable: true })
  priority: OperationPriority | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignee_id' })
  assignee: User | null;

  @Column({ name: 'assignee_id', type: 'uuid', nullable: true })
  assigneeId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_by_id' })
  assignedBy: User | null;

  @Column({ name: 'assigned_by_id', type: 'uuid', nullable: true })
  assignedById: string | null;

  /** Tenant scope: which owner (or solo user) this operation belongs to. */
  @Index()
  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  ownerId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
