/**
 * Saved fields client: if VITE_API_URL is set, POST/GET against the Nest API and mirror to
 * localStorage; otherwise operate on localStorage only with `local-<uuid>` IDs.
 */

export type SavedFieldSummary = {
  id: string
  name: string
  createdAt: string
  rings: [number, number][][]
}

const LS_KEY = 'fieldvision_saved_fields_v1'
const LS_ACTIVE_MAP_FIELD_KEY = 'fieldvision_map_active_field_id_v1'
const SS_MAP_CLEARED_KEY = 'fieldvision_map_user_cleared_v1'

function baseUrl(): string | null {
  const b = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')?.trim()
  return b || null
}

function localList(): SavedFieldSummary[] {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return []
    const p = JSON.parse(raw) as SavedFieldSummary[]
    return Array.isArray(p) ? p : []
  } catch {
    return []
  }
}

function localSave(entry: SavedFieldSummary): void {
  const list = localList().filter((x) => x.id !== entry.id)
  list.unshift(entry)
  localStorage.setItem(LS_KEY, JSON.stringify(list))
}

function sortSavedDesc(list: SavedFieldSummary[]): SavedFieldSummary[] {
  return [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

function mapStereo70Row(row: {
  id: string
  createdAt: string
  geometryJson: [number, number][][]
  metadata?: Record<string, unknown> | null
}): SavedFieldSummary {
  return {
    id: row.id,
    name: String(row.metadata?.name ?? 'Elmentett föld'),
    createdAt:
      typeof row.createdAt === 'string'
        ? row.createdAt
        : new Date(row.createdAt).toISOString(),
    rings: row.geometryJson,
  }
}

/** Merge API + localStorage lists; on id collision the API row wins (server is the source of truth). */
function mergeSavedLists(
  apiRows: SavedFieldSummary[],
  localRows: SavedFieldSummary[],
): SavedFieldSummary[] {
  const byId = new Map<string, SavedFieldSummary>()
  for (const x of localRows) byId.set(x.id, x)
  for (const x of apiRows) byId.set(x.id, x)
  return sortSavedDesc([...byId.values()])
}

export async function listSavedFields(): Promise<SavedFieldSummary[]> {
  const localRows = localList()
  const api = baseUrl()
  if (!api) {
    return sortSavedDesc(localRows)
  }
  try {
    const r = await fetch(`${api}/field-geometry/stereo70`)
    if (!r.ok) throw new Error(`API ${r.status}`)
    const raw = (await r.json()) as unknown
    const rows = Array.isArray(raw) ? raw : []
    const apiRows = rows.map((row) =>
      mapStereo70Row(
        row as {
          id: string
          createdAt: string
          geometryJson: [number, number][][]
          metadata?: Record<string, unknown> | null
        },
      ),
    )
    return mergeSavedLists(apiRows, localRows)
  } catch {
    return sortSavedDesc(localRows)
  }
}

export async function getSavedField(id: string): Promise<SavedFieldSummary | null> {
  const localHit = localList().find((x) => x.id === id) ?? null
  const api = baseUrl()
  if (api) {
    try {
      const r = await fetch(`${api}/field-geometry/stereo70/${encodeURIComponent(id)}`)
      if (r.status === 404) return localHit
      if (!r.ok) throw new Error(`API ${r.status}`)
      const row = (await r.json()) as {
        id: string
        createdAt: string
        geometryJson: [number, number][][]
        metadata?: Record<string, unknown> | null
      }
      return mapStereo70Row(row)
    } catch {
      return localHit
    }
  }
  return localHit
}

export async function saveField(params: {
  rings: [number, number][][]
  name: string
  sourceText?: string
  metadata?: Record<string, unknown>
}): Promise<SavedFieldSummary> {
  const api = baseUrl()
  const name = params.name.trim() || 'Elmentett föld'
  const mergedMeta: Record<string, unknown> = { ...(params.metadata ?? {}), name }
  if (api) {
    const r = await fetch(`${api}/field-geometry/stereo70`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rings: params.rings,
        sourceText: params.sourceText ?? null,
        metadata: mergedMeta,
      }),
    })
    if (!r.ok) {
      const t = await r.text().catch(() => '')
      throw new Error(t.slice(0, 200) || `Mentés sikertelen (${r.status})`)
    }
    const row = (await r.json()) as {
      id: string
      createdAt: string
      geometryJson: [number, number][][]
      metadata?: Record<string, unknown> | null
    }
    const entry: SavedFieldSummary = {
      id: row.id,
      name: String(row.metadata?.name ?? name),
      createdAt:
        typeof row.createdAt === 'string'
          ? row.createdAt
          : new Date(row.createdAt).toISOString(),
      rings: row.geometryJson,
    }
    localSave(entry)
    return entry
  }
  const id = `local-${crypto.randomUUID?.() ?? String(Date.now())}`
  const entry: SavedFieldSummary = {
    id,
    name,
    createdAt: new Date().toISOString(),
    rings: params.rings,
  }
  localSave(entry)
  return entry
}

export async function deleteSavedField(id: string): Promise<void> {
  const api = baseUrl()
  if (api) {
    const r = await fetch(`${api}/field-geometry/stereo70/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
    if (!r.ok && r.status !== 404) throw new Error(`Törlés sikertelen (${r.status})`)
  }
  const next = localList().filter((x) => x.id !== id)
  localStorage.setItem(LS_KEY, JSON.stringify(next))
  if (getActiveMapFieldId() === id) setActiveMapFieldId(null)
}

export function hasSaveBackend(): boolean {
  return Boolean(baseUrl())
}

export function getActiveMapFieldId(): string | null {
  try {
    const v = localStorage.getItem(LS_ACTIVE_MAP_FIELD_KEY)?.trim()
    return v || null
  } catch {
    return null
  }
}

export function setActiveMapFieldId(id: string | null): void {
  try {
    if (id) localStorage.setItem(LS_ACTIVE_MAP_FIELD_KEY, id)
    else localStorage.removeItem(LS_ACTIVE_MAP_FIELD_KEY)
  } catch {
    /* ignore */
  }
}

export function markMapSessionCleared(): void {
  try {
    sessionStorage.setItem(SS_MAP_CLEARED_KEY, '1')
  } catch {
    /* ignore */
  }
}

export function clearMapSessionClearedMark(): void {
  try {
    sessionStorage.removeItem(SS_MAP_CLEARED_KEY)
  } catch {
    /* ignore */
  }
}

export function wasMapSessionCleared(): boolean {
  try {
    return sessionStorage.getItem(SS_MAP_CLEARED_KEY) === '1'
  } catch {
    return false
  }
}
