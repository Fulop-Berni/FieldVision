import { apiFetch } from './apiBase'

export type CropTypeSummary = {
  id: string
  key: string
  label: string
  color: string | null
  builtin: boolean
  createdAt: string | null
}

export type CreateCropTypePayload = {
  key: string
  label: string
  color?: string
}

export type UpdateCropTypePayload = {
  label?: string
  color?: string
}

export function listCropTypes(): Promise<CropTypeSummary[]> {
  return apiFetch<CropTypeSummary[]>('/crop-types')
}

export function createCropType(
  payload: CreateCropTypePayload,
): Promise<CropTypeSummary> {
  return apiFetch<CropTypeSummary>('/crop-types', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateCropType(
  id: string,
  payload: UpdateCropTypePayload,
): Promise<CropTypeSummary> {
  return apiFetch<CropTypeSummary>(`/crop-types/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function deleteCropType(
  id: string,
): Promise<{ deleted: true; id: string }> {
  return apiFetch<{ deleted: true; id: string }>(
    `/crop-types/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}
