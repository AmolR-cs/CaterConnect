import type {
  AdminCatererDetail,
  AdminCatererListItem,
  AdminUserItem,
  ModerationActionPayload,
  ModerationStatus,
  PlatformStats,
  UserRole,
  UserStatus,
} from '@caterconnect/shared';

import { api } from './api';

export function fetchPlatformStats(signal?: AbortSignal): Promise<PlatformStats> {
  return api<PlatformStats>('/api/admin/stats', { signal });
}

export function fetchAdminCaterers(
  status?: ModerationStatus,
  signal?: AbortSignal
): Promise<AdminCatererListItem[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return api<AdminCatererListItem[]>(`/api/admin/caterers${query}`, { signal });
}

export function fetchAdminCatererDetail(
  id: number,
  signal?: AbortSignal
): Promise<AdminCatererDetail> {
  return api<AdminCatererDetail>(`/api/admin/caterers/${id}`, { signal });
}

export function updateModerationStatus(
  id: number,
  payload: ModerationActionPayload
): Promise<AdminCatererDetail> {
  return api<AdminCatererDetail>(`/api/admin/caterers/${id}/status`, {
    method: 'POST',
    body: payload,
  });
}

export function approveCaterer(id: number, reason?: string): Promise<AdminCatererDetail> {
  return api<AdminCatererDetail>(`/api/admin/caterers/${id}/approve`, {
    method: 'POST',
    body: { reason },
  });
}

export function suspendCaterer(id: number, reason?: string): Promise<AdminCatererDetail> {
  return api<AdminCatererDetail>(`/api/admin/caterers/${id}/suspend`, {
    method: 'POST',
    body: { reason },
  });
}

export function reinstateCaterer(id: number, reason?: string): Promise<AdminCatererDetail> {
  return api<AdminCatererDetail>(`/api/admin/caterers/${id}/reinstate`, {
    method: 'POST',
    body: { reason },
  });
}

export function fetchAdminUsers(
  role?: UserRole,
  signal?: AbortSignal
): Promise<AdminUserItem[]> {
  const query = role ? `?role=${encodeURIComponent(role)}` : '';
  return api<AdminUserItem[]>(`/api/admin/users${query}`, { signal });
}

export function updateUserStatus(
  id: number,
  status: UserStatus
): Promise<AdminUserItem> {
  return api<AdminUserItem>(`/api/admin/users/${id}/status`, {
    method: 'POST',
    body: { status },
  });
}
