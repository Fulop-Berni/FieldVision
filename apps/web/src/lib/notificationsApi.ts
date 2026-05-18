import { apiFetch } from './apiBase'

export type NotificationItem = {
  id: string
  title: string
  text: string
  kind: string
  relatedOperationId: string | null
  read: boolean
  createdAt: string
}

export function listNotifications(limit = 20): Promise<NotificationItem[]> {
  return apiFetch<NotificationItem[]>(`/notifications?limit=${limit}`)
}

export function getUnreadCount(): Promise<{ count: number }> {
  return apiFetch<{ count: number }>('/notifications/unread-count')
}

export function markRead(id: string): Promise<NotificationItem> {
  return apiFetch<NotificationItem>(
    `/notifications/${encodeURIComponent(id)}/read`,
    { method: 'PATCH' },
  )
}

export function markAllRead(): Promise<{ updated: number }> {
  return apiFetch<{ updated: number }>('/notifications/read-all', {
    method: 'POST',
  })
}
