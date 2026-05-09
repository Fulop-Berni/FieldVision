import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { FieldInputStereo70 } from './field-input-stereo70.entity';
import type { Wgs84GeoJson } from './geojson.types';

@Entity('field_geometry_wgs84')
export class FieldGeometryWgs84 {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => FieldInputStereo70, (input) => input.wgs84Geometry, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'stereo70_input_id' })
  stereo70Input: FieldInputStereo70;

  @Column({ type: 'jsonb' })
  geojson: Wgs84GeoJson;

  @Column({
    name: 'transform_library',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  transformLibrary: string | null;

  @Column({ name: 'transformed_at', type: 'timestamptz' })
  transformedAt: Date;
}
