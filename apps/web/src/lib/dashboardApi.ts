import { apiFetch } from './apiBase'

export type DashboardStats = {
  fieldsCount: number
  equipmentCount: number
  equipmentInUse: number
  activeOperationsCount: number
  totalYieldT: number
  upcomingHigh: number
}

export function getDashboardStats(): Promise<DashboardStats> {
  return apiFetch<DashboardStats>('/dashboard/stats')
}
