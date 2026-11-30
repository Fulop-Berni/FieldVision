import {
  Column,
  CreateDateColumn,
  Entity,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { FieldGeometryWgs84 } from './field-geometry-wgs84.entity';

@Entity('field_input_stereo70')
export class FieldInputStereo70 {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 32, default: 'EPSG:3844' })
  crs: string;

  /** Outer array of rings; each ring is a list of [E,N] meter pairs in Stereo 70. */
  @Column({ name: 'geometry_json', type: 'jsonb' })
  geometryJson: [number, number][][];

  @Column({ name: 'source_text', type: 'text', nullable: true })
  sourceText: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;

  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  ownerId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @OneToOne(() => FieldGeometryWgs84, (g) => g.stereo70Input)
  wgs84Geometry?: FieldGeometryWgs84;
}
