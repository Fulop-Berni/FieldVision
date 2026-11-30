import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Activity } from '../entities/activity.entity';
import { CropType } from '../entities/crop-type.entity';
import { Equipment } from '../entities/equipment.entity';
import { EquipmentUtilization } from '../entities/equipment-utilization.entity';
import { Field } from '../entities/field.entity';
import { FieldGeometryWgs84 } from '../entities/field-geometry-wgs84.entity';
import { FieldHistoryEntry } from '../entities/field-history.entity';
import { FieldInputStereo70 } from '../entities/field-input-stereo70.entity';
import { Notification } from '../entities/notification.entity';
import { Operation } from '../entities/operation.entity';
import { OperationType } from '../entities/operation-type.entity';
import { User } from '../entities/user.entity';
import { WorkerInvite } from '../entities/worker-invite.entity';

function env(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: env('DATABASE_HOST', 'localhost'),
  port: Number.parseInt(env('DATABASE_PORT', '5432'), 10),
  username: env('DATABASE_USER', 'fieldvision'),
  password: env('DATABASE_PASSWORD', 'fieldvision'),
  database: env('DATABASE_NAME', 'fieldvision'),
  entities: [
    FieldInputStereo70,
    FieldGeometryWgs84,
    Field,
    FieldHistoryEntry,
    Equipment,
    EquipmentUtilization,
    Operation,
    Activity,
    User,
    WorkerInvite,
    Notification,
    CropType,
    OperationType,
  ],
  synchronize: true,
});

let initPromise: Promise<DataSource> | null = null;

export async function ensureDataSource(): Promise<DataSource> {
  if (AppDataSource.isInitialized) return AppDataSource;
  if (!initPromise) {
    initPromise = AppDataSource.initialize().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function getDataSource(): Promise<DataSource> {
  return ensureDataSource();
}