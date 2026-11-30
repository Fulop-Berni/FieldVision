import { apiFetch } from './apiBase'
import { authStore } from './authStore.svelte'
import { appendEventBestEffort } from './ledgerClient'
import { fieldDetailToLedgerEvent } from './ledger/eventMapper'

export type Wgs84GeoJson =
  | { type: 'Polygon'; coordinates: [number, number][][] }
  | { type: 'MultiPolygon'; coordinates: [number, number][][][] }

export type FieldGeometrySummary = {
  id: string
  geojson: Wgs84GeoJson | null
}

export type FieldSummary = {
  id: string
  name: string
  cropType: string
  cropKey: string
  sizeHa: number
  status: string
  harvestWindow: string | null
  farmName: string | null
  createdAt: string
  geometry: FieldGeometrySummary | null
}

export type FieldHistoryItem = {
  id: string
  season: string
  crop: string
  note: string | null
  recordedAt: string
}

export type FieldDetail = FieldSummary & {
  owner: string | null
  seasonTitle: string | null
  planting: string | null
  harvest: string | null
  yieldEst: string | null
  growth: string | null
  soil: string | null
  lastSample: string | null
  weatherNote: string | null
  soilNote: string | null
  history: FieldHistoryItem[]
}

export type CreateFieldPayload = {
  name: string
  cropType: string
  cropKey: string
  sizeHa?: number
  status?: string
  harvestWindow?: string
  farmName?: string
  owner?: string
  seasonTitle?: string
  planting?: string
  harvest?: string
  yieldEst?: string
  growth?: string
  soil?: string
  lastSample?: string
  weatherNote?: string
  soilNote?: string
  geometryInputId?: string
}

export type UpdateFieldPayload = Partial<CreateFieldPayload> & {
  geometryInputId?: string | null
}

export type CreateHistoryPayload = {
  season: string
  crop: string
  note?: string
}

export function listFields(): Promise<FieldSummary[]> {
  return apiFetch<FieldSummary[]>('/fields')
}

export function getField(id: string): Promise<FieldDetail> {
  return apiFetch<FieldDetail>(`/fields/${encodeURIComponent(id)}`)
}

async function syncFieldToLedger(
  field: FieldDetail,
  action: 'create' | 'update',
  linkedGeometryId?: string | null,
): Promise<void> {
  const actorId = authStore.user?.id ?? null
  const record = fieldDetailToLedgerEvent(
    field,
    actorId,
    action,
    linkedGeometryId ?? field.geometry?.id ?? null,
  )
  await appendEventBestEffort(record)
}

export async function createField(
  payload: CreateFieldPayload,
): Promise<FieldDetail> {
  const created = await apiFetch<FieldDetail>('/fields', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  void syncFieldToLedger(created, 'create', payload.geometryInputId)
  return created
}

export async function updateField(
  id: string,
  payload: UpdateFieldPayload,
): Promise<FieldDetail> {
  const updated = await apiFetch<FieldDetail>(
    `/fields/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  )
  void syncFieldToLedger(
    updated,
    'update',
    payload.geometryInputId ?? updated.geometry?.id,
  )
  return updated
}

export function deleteField(id: string): Promise<{ deleted: true; id: string }> {
  return apiFetch<{ deleted: true; id: string }>(
    `/fields/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

export function addFieldHistory(
  fieldId: string,
  payload: CreateHistoryPayload,
): Promise<FieldHistoryItem> {
  return apiFetch<FieldHistoryItem>(
    `/fields/${encodeURIComponent(fieldId)}/history`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )
}

export function removeFieldHistory(
  fieldId: string,
  entryId: string,
): Promise<{ deleted: true; id: string }> {
  return apiFetch<{ deleted: true; id: string }>(
    `/fields/${encodeURIComponent(fieldId)}/history/${encodeURIComponent(entryId)}`,
    { method: 'DELETE' },
  )
}
