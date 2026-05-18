import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityModule } from '../activity/activity.module';
import { AuthModule } from '../auth/auth.module';
import { Field } from '../field/field.entity';
import { EquipmentUtilization } from './equipment-utilization.entity';
import { EquipmentController } from './equipment.controller';
import { EquipmentService } from './equipment.service';
import { Equipment } from './equipment.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Equipment, EquipmentUtilization, Field]),
    ActivityModule,
    AuthModule,
  ],
  controllers: [EquipmentController],
  providers: [EquipmentService],
  exports: [EquipmentService],
})
export class EquipmentModule {}
