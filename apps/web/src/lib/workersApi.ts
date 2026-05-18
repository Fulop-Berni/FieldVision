import { apiFetch } from './apiBase'
import type { UserRole } from './authApi'

export type WorkerSummary = {
  id: string
  name: string
  email: string
  role: UserRole
  createdAt: string
}

export type WorkerInviteSummary = {
  id: string
  email: string
  role: UserRole
  createdAt: string
}

export function listWorkers(): Promise<WorkerSummary[]> {
  return apiFetch<WorkerSummary[]>('/workers')
}

export function detachWorker(
  id: string,
): Promise<{ detached: true; id: string }> {
  return apiFetch<{ detached: true; id: string }>(
    `/workers/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

export function listInvites(): Promise<WorkerInviteSummary[]> {
  return apiFetch<WorkerInviteSummary[]>('/workers/invites')
}

export function inviteWorker(payload: {
  email: string
  role?: UserRole
}): Promise<WorkerInviteSummary> {
  return apiFetch<WorkerInviteSummary>('/workers/invites', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function revokeInvite(
  id: string,
): Promise<{ revoked: true; id: string }> {
  return apiFetch<{ revoked: true; id: string }>(
    `/workers/invites/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}
