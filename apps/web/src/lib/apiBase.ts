export function apiBase(): string {
  const b = (import.meta.env.VITE_API_URL as string | undefined)
    ?.replace(/\/$/, '')
    ?.trim()
  if (!b) {
    throw new Error(
      'Hiányzik a VITE_API_URL környezeti változó — futtasd a NestJS API-t és állítsd be (pl. http://localhost:3000).',
    )
  }
  return b
}

export function hasApiBase(): boolean {
  const b = (import.meta.env.VITE_API_URL as string | undefined)?.trim()
  return Boolean(b)
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const url = `${apiBase()}${path}`
  const r = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  })
  if (!r.ok) {
    let detail = ''
    try {
      detail = await r.text()
    } catch {
      /* ignore */
    }
    const head = detail.slice(0, 240).replace(/\s+/g, ' ').trim()
    throw new Error(`API ${r.status}${head ? ` — ${head}` : ''}`)
  }
  if (r.status === 204) return undefined as T
  return (await r.json()) as T
}
