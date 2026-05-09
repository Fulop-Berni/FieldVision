import { apiFetch } from './apiBase'

export type ActivityItem = {
  id: string
  title: string
  text: string
  kind: string | null
  happenedAt: string
  createdAt: string
}

export function listActivity(limit = 5): Promise<ActivityItem[]> {
  return apiFetch<ActivityItem[]>(`/activity?limit=${limit}`)
}

export function createActivity(payload: {
  title: string
  text: string
  kind?: string
  happenedAt?: string
}): Promise<ActivityItem> {
  return apiFetch<ActivityItem>('/activity', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function deleteActivity(
  id: string,
): Promise<{ deleted: true; id: string }> {
  return apiFetch<{ deleted: true; id: string }>(
    `/activity/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}
