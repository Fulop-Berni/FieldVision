import type { User } from '../entities/user.entity';
import { equipmentService } from './equipment';
import { fieldService } from './field';
import { operationService } from './operation';

export type DashboardStats = {
  fieldsCount: number;
  equipmentCount: number;
  activeOperationsCount: number;
  totalYieldT: number;
  equipmentInUse: number;
  upcomingHigh: number;
};

class DashboardService {
    async stats(user: User): Promise<DashboardStats> {
    const [
      fieldsCount,
      equipmentStats,
      activeOperationsCount,
      totalYieldT,
      upcoming,
    ] = await Promise.all([
      fieldService.countAll(user),
      equipmentService.stats(user),
      operationService.countActive(user),
      fieldService.sumYieldEstTons(user),
      operationService.upcoming(user, 20),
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

export const dashboardService = new DashboardService();
