import { Injectable } from '@nestjs/common';
import type { User } from '../auth/user.entity';
import { EquipmentService } from '../equipment/equipment.service';
import { FieldService } from '../field/field.service';
import { OperationService } from '../operation/operation.service';

export type DashboardStats = {
  fieldsCount: number;
  equipmentCount: number;
  activeOperationsCount: number;
  totalYieldT: number;
  equipmentInUse: number;
  upcomingHigh: number;
};

@Injectable()
export class DashboardService {
  constructor(
    private readonly fields: FieldService,
    private readonly equipment: EquipmentService,
    private readonly operations: OperationService,
  ) {}

  async stats(user: User): Promise<DashboardStats> {
    const [
      fieldsCount,
      equipmentStats,
      activeOperationsCount,
      totalYieldT,
      upcoming,
    ] = await Promise.all([
      this.fields.countAll(user),
      this.equipment.stats(user),
      this.operations.countActive(user),
      this.fields.sumYieldEstTons(user),
      this.operations.upcoming(user, 20),
    ]);
    return {
      fieldsCount,
      equipmentCount: equipmentStats.count,
      equipmentInUse: equipmentStats.byStatus.in_use,
      activeOperationsCount,
      totalYieldT,
      upcomingHigh: upcoming.filter((o) => o.priority === 'high').length,
    };
  }
}
