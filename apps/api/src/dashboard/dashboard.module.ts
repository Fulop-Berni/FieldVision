import { Module } from '@nestjs/common';
import { EquipmentModule } from '../equipment/equipment.module';
import { FieldModule } from '../field/field.module';
import { OperationModule } from '../operation/operation.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [FieldModule, EquipmentModule, OperationModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
