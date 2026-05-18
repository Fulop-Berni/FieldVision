export const AUTH_TOKEN_STORAGE_KEY = 'fieldvision_auth_token_v1'

export class ApiError extends Error {
  status: number
  body: string
  constructor(status: number, body: string) {
    super(`API ${status}${body ? ` — ${body}` : ''}`)
    this.status = status
    this.body = body
  }
}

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

function readToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const url = `${apiBase()}${path}`
  const token = readToken()
  const isFormData =
    typeof FormData !== 'undefined' && init?.body instanceof FormData
  const r = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body && !isFormData
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
    throw new ApiError(r.status, head)
  }
  if (r.status === 204) return undefined as T
  return (await r.json()) as T
}
