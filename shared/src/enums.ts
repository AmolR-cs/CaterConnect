/** Canonical option lists. Values are stored as strings in MySQL and validated by the zod schemas below. */

export const CUISINES = [
  'North Indian',
  'South Indian',
  'Chinese',
  'Continental',
  'Mughlai',
  'Gujarati',
  'Punjabi',
  'Italian',
  'Desserts & Baking',
  'Live Counters',
] as const;
export type Cuisine = (typeof CUISINES)[number];

export const EVENT_TYPES = [
  'Wedding',
  'Reception',
  'Engagement',
  'Birthday Party',
  'Corporate Event',
  'Housewarming',
  'Festival Celebration',
  'Baby Shower',
  'Anniversary',
  'Farewell Party',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const MEAL_TYPES = ['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Jain', 'Halal', 'Mixed'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const CITIES = [
  'Mumbai',
  'Pune',
  'Delhi',
  'Bengaluru',
  'Hyderabad',
  'Nagpur',
  'Nashik',
] as const;
export type City = (typeof CITIES)[number];

export const USER_ROLES = ['CUSTOMER', 'CATERER', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'DEACTIVATED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const EVENT_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const ENQUIRY_STATUSES = [
  'SENT',
  'VIEWED',
  'QUOTED',
  'DECLINED',
  'WITHDRAWN',
  'CLOSED',
] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const QUOTATION_STATUSES = ['SENT', 'REVISED', 'ACCEPTED', 'DECLINED', 'EXPIRED'] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export const AGREEMENT_STATUSES = ['ACCEPTED', 'DECLINED', 'CANCELLED'] as const;
export type AgreementStatus = (typeof AGREEMENT_STATUSES)[number];

export const MODERATION_STATUSES = ['PENDING_REVIEW', 'APPROVED', 'SUSPENDED'] as const;
export type ModerationStatus = (typeof MODERATION_STATUSES)[number];
