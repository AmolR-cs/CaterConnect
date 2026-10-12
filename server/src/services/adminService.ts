import type {
  AdminCatererDetail,
  AdminCatererListItem,
  AdminUserItem,
  ModerationStatus,
  PlatformStats,
  UserRole,
  UserStatus,
} from '@caterconnect/shared';

import { withTransaction } from '../db/pool.js';
import { conflictError, notFoundError } from '../middleware/errors.js';
import {
  findCatererForModerationById,
  findCaterersForModeration,
  findUserById,
  findUsers,
  getPlatformStats,
  lockCatererProfileForUpdate,
  updateCatererModerationStatus,
  updateUserStatus,
} from '../repositories/admin.js';
import { appendStatusHistory } from '../repositories/enquiries.js';

export async function listCaterersForModeration(
  status?: ModerationStatus
): Promise<AdminCatererListItem[]> {
  return findCaterersForModeration(status);
}

export async function getCatererModerationDetail(id: number): Promise<AdminCatererDetail> {
  const caterer = await findCatererForModerationById(id);
  if (!caterer) {
    throw notFoundError('Caterer profile not found.');
  }
  return caterer;
}

const LEGAL_TRANSITIONS: Record<ModerationStatus, ModerationStatus[]> = {
  PENDING_REVIEW: ['APPROVED', 'SUSPENDED'],
  APPROVED: ['SUSPENDED'],
  SUSPENDED: ['APPROVED'],
};

export async function transitionCatererModeration(
  catererId: number,
  toStatus: ModerationStatus,
  reason: string | null | undefined,
  adminId: number
): Promise<AdminCatererDetail> {
  await withTransaction(async (connection) => {
    const existing = await lockCatererProfileForUpdate(catererId, connection);
    if (!existing) {
      throw notFoundError('Caterer profile not found.');
    }

    const fromStatus = existing.moderationStatus;

    if (fromStatus === toStatus) {
      throw conflictError(`Caterer profile is already ${toStatus}.`);
    }

    const allowed = LEGAL_TRANSITIONS[fromStatus] ?? [];
    if (!allowed.includes(toStatus)) {
      throw conflictError(
        `Illegal moderation transition from ${fromStatus} to ${toStatus}.`
      );
    }

    await updateCatererModerationStatus(catererId, toStatus, connection);

    await appendStatusHistory(
      'CATERER_PROFILE',
      catererId,
      fromStatus,
      toStatus,
      adminId,
      connection,
      reason ?? null
    );
  });

  return getCatererModerationDetail(catererId);
}

export async function listUsers(role?: UserRole): Promise<AdminUserItem[]> {
  return findUsers(role);
}

export async function changeUserStatus(
  userId: number,
  status: UserStatus,
  actingAdminId: number
): Promise<AdminUserItem> {
  if (userId === actingAdminId && status === 'DEACTIVATED') {
    throw conflictError('You cannot deactivate your own administrator account.');
  }

  const user = await findUserById(userId);
  if (!user) {
    throw notFoundError('User account not found.');
  }

  if (user.status === status) {
    return user;
  }

  await updateUserStatus(userId, status);
  return { ...user, status };
}

export async function fetchPlatformStats(): Promise<PlatformStats> {
  return getPlatformStats();
}
