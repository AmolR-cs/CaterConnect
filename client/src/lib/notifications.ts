import { api } from './api';

export interface NotificationDto {
  id: number;
  userId: number;
  type: string;
  title: string;
  body: string;
  entityType: string | null;
  entityId: number | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: NotificationDto[];
  unreadCount: number;
}

export function fetchNotifications(signal?: AbortSignal): Promise<NotificationsResponse> {
  return api<NotificationsResponse>('/api/notifications', { signal });
}

export function markNotificationRead(id: number): Promise<{ ok: boolean }> {
  return api<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: 'PUT' });
}

export function markAllNotificationsRead(): Promise<{ ok: boolean }> {
  return api<{ ok: boolean }>('/api/notifications/read-all', { method: 'PUT' });
}
