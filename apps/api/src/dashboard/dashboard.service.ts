import { Injectable } from '@nestjs/common';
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

  async stats(): Promise<DashboardStats> {
    const [
      fieldsCount,
      equipmentStats,
      activeOperationsCount,
      totalYieldT,
      upcoming,
    ] = await Promise.all([
      this.fields.countAll(),
      this.equipment.stats(),
      this.operations.countActive(),
      this.fields.sumYieldEstTons(),
      this.operations.upcoming(20),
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
