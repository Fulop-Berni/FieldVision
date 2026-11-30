import type { SavedFieldSummary } from '../fieldGeometryApi'
import type { FieldDetail, FieldSummary } from '../fieldsApi'
import type { OperationSummary } from '../operationsApi'

export type LedgerEventType =
  | 'harvest'
  | 'transport'
  | 'storage'
  | 'sale'
  | 'operation'
  | 'field'

export type LedgerEventRecord = {
  event_id: string
  event_type: LedgerEventType
  timestamp: string
  crop: string | null
  quantity_kg: number | null
  from_location: string | null
  to_location: string | null
  actor: string | null
  geometry_stereo70_rings?: [number, number][][] | null
  source_text?: string | null
  source_truncated?: boolean | null
  rings_truncated?: boolean | null
  size_ha?: number | null
  linked_geometry_id?: string | null
  field_name?: string | null
  farm_name?: string | null
  yield_est?: string | null
  soil?: string | null
}

const MAX_SOURCE_TEXT_CHARS = 8192
const MAX_RING_POINTS = 10_000

function mapOperationType(opType: string): LedgerEventType {
  if (opType === 'harvesting') return 'harvest'
  return 'operation'
}

function countRingPoints(rings: [number, number][][]): number {
  let n = 0
  for (const ring of rings) {
    n += ring.length
  }
  return n
}

function truncateRings(
  rings: [number, number][][],
): { rings: [number, number][][]; rings_truncated: boolean } {
  if (countRingPoints(rings) <= MAX_RING_POINTS) {
    return { rings, rings_truncated: false }
  }
  const out: [number, number][][] = []
  let budget = MAX_RING_POINTS
  for (const ring of rings) {
    if (budget <= 0) break
    const slice = ring.slice(0, budget)
    budget -= slice.length
    if (slice.length > 0) out.push(slice)
  }
  return { rings: out, rings_truncated: true }
}

function truncateSourceText(text: string | undefined): {
  source_text: string | null
  source_truncated: boolean | null
} {
  if (!text?.trim()) return { source_text: null, source_truncated: null }
  if (text.length <= MAX_SOURCE_TEXT_CHARS) {
    return { source_text: text, source_truncated: false }
  }
  return {
    source_text: text.slice(0, MAX_SOURCE_TEXT_CHARS),
    source_truncated: true,
  }
}

/**
 * Map a saved FieldVision operation into the ledger EventRecord (canonical keys).
 */
export function operationToLedgerEvent(
  op: OperationSummary,
  actorId: string | null,
): LedgerEventRecord {
  return {
    event_id: op.id,
    event_type: mapOperationType(op.type),
    timestamp: op.startAt,
    crop: op.crop,
    quantity_kg: null,
    from_location: op.fieldName ?? op.fieldId,
    to_location: op.machinery ?? op.statusNote,
    actor: actorId,
  }
}

export function geometryToLedgerEvent(
  entry: SavedFieldSummary,
  actorId: string | null,
  extras?: { sourceText?: string },
): LedgerEventRecord {
  const { rings, rings_truncated } = truncateRings(entry.rings)
  const { source_text, source_truncated } = truncateSourceText(extras?.sourceText)
  return {
    event_id: entry.id,
    event_type: 'field',
    timestamp: entry.createdAt,
    crop: null,
    quantity_kg: null,
    from_location: entry.name,
    to_location: null,
    actor: actorId,
    geometry_stereo70_rings: rings,
    rings_truncated: rings_truncated || null,
    source_text,
    source_truncated: source_truncated ?? null,
    field_name: entry.name,
  }
}

export function fieldDetailToLedgerEvent(
  field: FieldDetail | FieldSummary,
  actorId: string | null,
  action: 'create' | 'update',
  linkedGeometryId?: string | null,
): LedgerEventRecord {
  const detail = field as FieldDetail
  const timestamp =
    action === 'create'
      ? field.createdAt
      : new Date().toISOString()

  return {
    event_id: field.id,
    event_type: 'field',
    timestamp,
    crop: field.cropKey,
    quantity_kg: null,
    from_location: field.name,
    to_location: null,
    actor: actorId,
    size_ha: field.sizeHa,
    linked_geometry_id: linkedGeometryId ?? null,
    field_name: field.name,
    farm_name: field.farmName,
    yield_est: detail.yieldEst ?? null,
    soil: detail.soil ?? null,
  }
}