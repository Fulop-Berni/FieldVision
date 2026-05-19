import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Activity } from './activity/activity.entity';
import { ActivityModule } from './activity/activity.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { User } from './auth/user.entity';
import { WorkerInvite } from './auth/worker-invite.entity';
import { CropType } from './crop-type/crop-type.entity';
import { CropTypeModule } from './crop-type/crop-type.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { Equipment } from './equipment/equipment.entity';
import { EquipmentModule } from './equipment/equipment.module';
import { EquipmentUtilization } from './equipment/equipment-utilization.entity';
import { FieldGeometryWgs84 } from './field-geometry/field-geometry-wgs84.entity';
import { FieldGeometryModule } from './field-geometry/field-geometry.module';
import { FieldInputStereo70 } from './field-geometry/field-input-stereo70.entity';
import { FieldHistoryEntry } from './field/field-history.entity';
import { FieldModule } from './field/field.module';
import { Field } from './field/field.entity';
import { GeocodingModule } from './geocoding/geocoding.module';
import { Notification } from './notifications/notification.entity';
import { NotificationsModule } from './notifications/notifications.module';
import { OperationType } from './operation-type/operation-type.entity';
import { OperationTypeModule } from './operation-type/operation-type.module';
import { Operation } from './operation/operation.entity';
import { OperationModule } from './operation/operation.module';
import { WeatherModule } from './weather/weather.module';
import { WorkersModule } from './workers/workers.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DATABASE_HOST', 'localhost'),
        port: parseInt(config.get<string>('DATABASE_PORT', '5432'), 10),
        username: config.get<string>('DATABASE_USER', 'fieldvision'),
        password: config.get<string>('DATABASE_PASSWORD', 'fieldvision'),
        database: config.get<string>('DATABASE_NAME', 'fieldvision'),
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
      }),
    }),
    AuthModule,
    GeocodingModule,
    FieldGeometryModule,
    ActivityModule,
    FieldModule,
    EquipmentModule,
    OperationModule,
    NotificationsModule,
    WorkersModule,
    CropTypeModule,
    OperationTypeModule,
    DashboardModule,
    WeatherModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
