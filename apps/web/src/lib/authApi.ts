import { apiFetch } from './apiBase'

export type UserRole = 'owner' | 'maintainer' | 'worker'

export type AuthUser = {
  id: string
  email: string
  name: string
  role: UserRole
  ownerId: string | null
  placeLabel: string | null
  placeLat: number | null
  placeLng: number | null
  createdAt: string
  updatedAt: string
}

export type AuthResult = { token: string; user: AuthUser }

export type RegisterPayload = {
  email: string
  password: string
  name: string
  role: UserRole
  placeLabel?: string
  placeLat?: number
  placeLng?: number
}

export type LoginPayload = { email: string; password: string }

export type UpdateProfilePayload = Partial<{
  name: string
  role: UserRole
  placeLabel: string | null
  placeLat: number | null
  placeLng: number | null
  password: string
}>

export function register(payload: RegisterPayload): Promise<AuthResult> {
  return apiFetch<AuthResult>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function login(payload: LoginPayload): Promise<AuthResult> {
  return apiFetch<AuthResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function me(): Promise<AuthUser> {
  return apiFetch<AuthUser>('/auth/me')
}

export function updateMe(payload: UpdateProfilePayload): Promise<AuthUser> {
  return apiFetch<AuthUser>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function roleLabel(role: UserRole): string {
  switch (role) {
    case 'owner':
      return 'Tulajdonos'
    case 'maintainer':
      return 'Fenntartó'
    case 'worker':
      return 'Dolgozó'
  }
}

export function roleInitials(name: string): string {
  const parts = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
  return parts.map((p) => p[0]!.toUpperCase()).join('') || '?'
}
