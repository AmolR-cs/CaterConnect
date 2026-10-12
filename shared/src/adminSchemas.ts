import { z } from 'zod';

import {
  MODERATION_STATUSES,
  USER_ROLES,
  USER_STATUSES,
  type ModerationStatus,
  type UserRole,
  type UserStatus,
} from './enums.js';

export const adminCatererQuerySchema = z.object({
  status: z.enum(MODERATION_STATUSES).optional(),
});

export type AdminCatererQuery = z.infer<typeof adminCatererQuerySchema>;

export const moderationActionPayloadSchema = z.object({
  status: z.enum(MODERATION_STATUSES),
  reason: z
    .string()
    .trim()
    .max(500, 'Reason must be at most 500 characters')
    .nullable()
    .optional(),
});

export type ModerationActionPayload = z.infer<typeof moderationActionPayloadSchema>;

export const adminUserStatusPayloadSchema = z.object({
  status: z.enum(USER_STATUSES),
});

export type AdminUserStatusPayload = z.infer<typeof adminUserStatusPayloadSchema>;

export const adminUserQuerySchema = z.object({
  role: z.enum(USER_ROLES).optional(),
});

export type AdminUserQuery = z.infer<typeof adminUserQuerySchema>;

export interface ModerationHistoryItem {
  id: number;
  fromStatus: string | null;
  toStatus: string;
  actorId: number | null;
  actorName: string | null;
  reason: string | null;
  createdAt: string;
}

export interface AdminCatererListItem {
  userId: number;
  businessName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string | null;
  baseCity: string;
  capacityMin: number;
  capacityMax: number;
  priceMinPp: number | null;
  priceMaxPp: number | null;
  moderationStatus: ModerationStatus;
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
  serviceAreas: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminCatererDetail extends AdminCatererListItem {
  tagline: string | null;
  intro: string | null;
  advanceNoticeDays: number | null;
  packages: unknown;
  history: ModerationHistoryItem[];
}

export interface AdminUserItem {
  id: number;
  role: UserRole;
  email: string;
  fullName: string;
  phone: string | null;
  status: UserStatus;
  createdAt: string;
}

export interface PlatformStats {
  users: {
    total: number;
    customers: number;
    caterers: number;
    admins: number;
  };
  events: {
    total: number;
    drafts: number;
    active: number;
    archived: number;
  };
  enquiries: {
    total: number;
    sent: number;
    viewed: number;
    quoted: number;
    closed: number;
  };
  quotations: {
    total: number;
    sent: number;
    revised: number;
    accepted: number;
    declined: number;
  };
  agreements: {
    total: number;
    accepted: number;
    cancelled: number;
  };
  catererModeration: {
    total: number;
    pendingReview: number;
    approved: number;
    suspended: number;
  };
}
