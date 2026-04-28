/**
 * Elmentett földek: ha van VITE_API_URL → POST/GET a Nest API-n; különben localStorage.
 */

export type SavedFieldSummary = {
  id: string
  name: string
  createdAt: string
  rings: [number, number][][]
}

const LS_KEY = 'fieldvision_saved_fields_v1'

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

export async function listSavedFields(): Promise<SavedFieldSummary[]> {
  const api = baseUrl()
  if (api) {
    const r = await fetch(`${api}/field-geometry/stereo70`)
    if (!r.ok) throw new Error(`API ${r.status}`)
    const rows = (await r.json()) as Array<{
      id: string
      createdAt: string
      geometryJson: [number, number][][]
      metadata?: Record<string, unknown> | null
    }>
    return rows.map((row) => ({
      id: row.id,
      name: String(row.metadata?.name ?? 'Elmentett föld'),
      createdAt:
        typeof row.createdAt === 'string'
          ? row.createdAt
          : new Date(row.createdAt).toISOString(),
      rings: row.geometryJson,
    }))
  }
  return localList().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

export async function getSavedField(id: string): Promise<SavedFieldSummary | null> {
  const api = baseUrl()
  if (api) {
    const r = await fetch(`${api}/field-geometry/stereo70/${encodeURIComponent(id)}`)
    if (r.status === 404) return null
    if (!r.ok) throw new Error(`API ${r.status}`)
    const row = (await r.json()) as {
      id: string
      createdAt: string
      geometryJson: [number, number][][]
      metadata?: Record<string, unknown> | null
    }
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
  return localList().find((x) => x.id === id) ?? null
}

export async function saveField(params: {
  rings: [number, number][][]
  name: string
  sourceText?: string
}): Promise<SavedFieldSummary> {
  const api = baseUrl()
  const name = params.name.trim() || 'Elmentett föld'
  if (api) {
    const r = await fetch(`${api}/field-geometry/stereo70`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rings: params.rings,
        sourceText: params.sourceText ?? null,
        metadata: { name },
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
    return {
      id: row.id,
      name: String(row.metadata?.name ?? name),
      createdAt:
        typeof row.createdAt === 'string'
          ? row.createdAt
          : new Date(row.createdAt).toISOString(),
      rings: row.geometryJson,
    }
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
    return
  }
  const next = localList().filter((x) => x.id !== id)
  localStorage.setItem(LS_KEY, JSON.stringify(next))
}

export function hasSaveBackend(): boolean {
  return Boolean(baseUrl())
}
