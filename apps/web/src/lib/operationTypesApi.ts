import { apiFetch } from './apiBase'

export type OperationTypeSummary = {
  id: string
  key: string
  label: string
  color: string | null
  builtin: boolean
  createdAt: string | null
}

export type CreateOperationTypePayload = {
  key: string
  label: string
  color?: string
}

export type UpdateOperationTypePayload = {
  label?: string
  color?: string
}

export function listOperationTypes(): Promise<OperationTypeSummary[]> {
  return apiFetch<OperationTypeSummary[]>('/operation-types')
}

export function createOperationType(
  payload: CreateOperationTypePayload,
): Promise<OperationTypeSummary> {
  return apiFetch<OperationTypeSummary>('/operation-types', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateOperationType(
  id: string,
  payload: UpdateOperationTypePayload,
): Promise<OperationTypeSummary> {
  return apiFetch<OperationTypeSummary>(
    `/operation-types/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  )
}

export function deleteOperationType(
  id: string,
): Promise<{ deleted: true; id: string }> {
  return apiFetch<{ deleted: true; id: string }>(
    `/operation-types/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}
