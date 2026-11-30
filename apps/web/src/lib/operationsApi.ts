import { apiFetch } from './apiBase'
import { authStore } from './authStore.svelte'
import { appendEventBestEffort } from './ledgerClient'
import { operationToLedgerEvent } from './ledger/eventMapper'

/**
 * Operation type keys are free strings — built-ins live in `builtinTypes.ts`
 * and custom per-owner ones are managed via /operation-types.
 */
export type OperationType = string

export type OperationPriority = 'low' | 'med' | 'high'

export type OperationSummary = {
  id: string
  title: string
  type: OperationType
  typeLabel: string
  fieldId: string | null
  fieldName: string | null
  crop: string | null
  startAt: string
  endAt: string
  machineryIds: string[]
  machinery: string | null
  statusNote: string | null
  priority: OperationPriority | null
  assigneeId: string | null
  assigneeName: string | null
}

export type OperationFilter = {
  key: OperationType
  label: string
  color: string
  count: number
}

export type CreateOperationPayload = {
  title: string
  type: OperationType
  typeLabel?: string
  fieldId?: string
  crop?: string
  startAt: string
  endAt: string
  machineryIds?: string[]
  machinery?: string
  statusNote?: string
  priority?: OperationPriority
  assigneeId?: string
}

export type UpdateOperationPayload = Partial<CreateOperationPayload> & {
  fieldId?: string | null
  assigneeId?: string | null
}

export function listOperations(args?: {
  from?: string
  to?: string
  type?: string
  fieldId?: string
}): Promise<OperationSummary[]> {
  const u = new URLSearchParams()
  if (args?.from) u.set('from', args.from)
  if (args?.to) u.set('to', args.to)
  if (args?.type) u.set('type', args.type)
  if (args?.fieldId) u.set('fieldId', args.fieldId)
  const qs = u.toString()
  return apiFetch<OperationSummary[]>(`/operations${qs ? `?${qs}` : ''}`)
}

export function listUpcomingOperations(limit = 3): Promise<OperationSummary[]> {
  return apiFetch<OperationSummary[]>(`/operations/upcoming?limit=${limit}`)
}

export function getOperationFilters(args?: {
  from?: string
  to?: string
}): Promise<OperationFilter[]> {
  const u = new URLSearchParams()
  if (args?.from) u.set('from', args.from)
  if (args?.to) u.set('to', args.to)
  const qs = u.toString()
  return apiFetch<OperationFilter[]>(
    `/operations/filters${qs ? `?${qs}` : ''}`,
  )
}

export function getOperation(id: string): Promise<OperationSummary> {
  return apiFetch<OperationSummary>(`/operations/${encodeURIComponent(id)}`)
}

async function syncOperationToLedger(op: OperationSummary): Promise<void> {
  const actorId = authStore.user?.id ?? null
  const record = operationToLedgerEvent(op, actorId)
  await appendEventBestEffort(record)
}

export async function createOperation(
  payload: CreateOperationPayload,
): Promise<OperationSummary> {
  const created = await apiFetch<OperationSummary>('/operations', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  void syncOperationToLedger(created)
  return created
}

export async function updateOperation(
  id: string,
  payload: UpdateOperationPayload,
): Promise<OperationSummary> {
  const updated = await apiFetch<OperationSummary>(
    `/operations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  )
  void syncOperationToLedger(updated)
  return updated
}

export function deleteOperation(
  id: string,
): Promise<{ deleted: true; id: string }> {
  return apiFetch<{ deleted: true; id: string }>(
    `/operations/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}
