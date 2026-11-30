import { apiBase, apiFetch } from './apiBase'

export const EQUIPMENT_IMAGE_MAX_BYTES = 8 * 1024 * 1024
const EQUIPMENT_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
])

export type EquipmentStatus = 'available' | 'in_use' | 'maintenance'

export type EquipmentSummary = {
  id: string
  name: string
  status: EquipmentStatus
  statusLabel: string
  specs: string | null
  assigned: { id: string; name: string } | null
  alert: string | null
  imageUrl: string | null
  valueEur: number | null
  createdAt: string
}

export type FleetStats = {
  totalValue: number | null
  alerts: number
  alertSample: string | null
  count: number
  byStatus: Record<EquipmentStatus | 'all', number>
}

export type UtilizationRow = {
  equipmentId: string
  name: string
  hours: number
}

export type CreateEquipmentPayload = {
  name: string
  status?: EquipmentStatus
  statusLabel?: string
  specs?: string
  assignedFieldId?: string
  alert?: string
  imageUrl?: string
  valueEur?: number
}

export type UpdateEquipmentPayload = Partial<CreateEquipmentPayload> & {
  assignedFieldId?: string | null
}

export function listEquipment(status?: string): Promise<EquipmentSummary[]> {
  const q = status ? `?status=${encodeURIComponent(status)}` : ''
  return apiFetch<EquipmentSummary[]>(`/equipment${q}`)
}

export function getEquipment(id: string): Promise<EquipmentSummary> {
  return apiFetch<EquipmentSummary>(`/equipment/${encodeURIComponent(id)}`)
}

export function createEquipment(
  payload: CreateEquipmentPayload,
): Promise<EquipmentSummary> {
  return apiFetch<EquipmentSummary>('/equipment', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateEquipment(
  id: string,
  payload: UpdateEquipmentPayload,
): Promise<EquipmentSummary> {
  return apiFetch<EquipmentSummary>(`/equipment/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function deleteEquipment(
  id: string,
): Promise<{ deleted: true; id: string }> {
  return apiFetch<{ deleted: true; id: string }>(
    `/equipment/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

export function getFleetStats(): Promise<FleetStats> {
  return apiFetch<FleetStats>('/equipment/stats')
}

export function getUtilization(days = 7): Promise<UtilizationRow[]> {
  return apiFetch<UtilizationRow[]>(`/equipment/utilization?days=${days}`)
}

export function logUtilization(
  id: string,
  payload: { day: string; hours: number },
): Promise<unknown> {
  return apiFetch(`/equipment/${encodeURIComponent(id)}/utilization`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function uploadEquipmentImage(
  id: string,
  file: File,
): Promise<EquipmentSummary> {
  const form = new FormData()
  form.append('image', file)
  return apiFetch<EquipmentSummary>(
    `/equipment/${encodeURIComponent(id)}/image`,
    { method: 'POST', body: form },
  )
}

export function deleteEquipmentImage(id: string): Promise<EquipmentSummary> {
  return apiFetch<EquipmentSummary>(
    `/equipment/${encodeURIComponent(id)}/image`,
    { method: 'DELETE' },
  )
}

/**
 * Returns a Hungarian validation error string if the file is not an accepted
 * image, or null if it's fine to upload.
 */
export function validateEquipmentImage(file: File): string | null {
  if (!EQUIPMENT_IMAGE_MIME.has(file.type)) {
    return 'Csak kép: JPEG, PNG, WebP vagy GIF.'
  }
  if (file.size > EQUIPMENT_IMAGE_MAX_BYTES) {
    return 'A kép maximum 8 MB lehet.'
  }
  return null
}

/**
 * The server stores image URLs as relative `/uploads/...` paths.  Resolve them
 * against the same origin (embedded API) so the browser loads uploads correctly.
 */
export function resolveEquipmentImageUrl(
  url: string | null | undefined,
): string | null {
  if (!url) return null
  if (/^https?:\/\//i.test(url)) return url
  if (url.startsWith('/uploads/')) {
    try {
      return `${apiBase()}${url}`
    } catch {
      return null
    }
  }
  return url
}
