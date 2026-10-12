import { z } from 'zod';

import {
  AGREEMENT_STATUSES,
  ENQUIRY_STATUSES,
  QUOTATION_STATUSES,
} from './enums.js';

/** Workflow payload constraints. */
export const WORKFLOW_CONSTRAINTS = {
  maxMessageLength: 2000,
  maxNoteLength: 2000,
  maxMenuDetailsLength: 2000,
  maxInclusionsLength: 1000,
  maxExclusionsLength: 1000,
  maxAdditionalChargesLength: 1000,
  maxCancelReasonLength: 500,
  maxQuotationReasonLength: 500,
} as const;

const idField = z.number().int().positive('ID must be a positive integer');
const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD date format');

export const enquiryPayloadSchema = z.object({
  eventId: idField,
  catererId: idField,
  message: z
    .string()
    .trim()
    .max(WORKFLOW_CONSTRAINTS.maxMessageLength, `Message must be at most ${WORKFLOW_CONSTRAINTS.maxMessageLength} characters`)
    .nullable()
    .optional(),
});

export type EnquiryPayload = z.infer<typeof enquiryPayloadSchema>;

export const enquiryStatusPayloadSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES),
  reason: z
    .string()
    .trim()
    .max(WORKFLOW_CONSTRAINTS.maxQuotationReasonLength)
    .nullable()
    .optional(),
});

export type EnquiryStatusPayload = z.infer<typeof enquiryStatusPayloadSchema>;

export const negotiationNotePayloadSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Enter a note')
    .max(WORKFLOW_CONSTRAINTS.maxNoteLength, `Note must be at most ${WORKFLOW_CONSTRAINTS.maxNoteLength} characters`),
});

export type NegotiationNotePayload = z.infer<typeof negotiationNotePayloadSchema>;

export const quotationPayloadSchema = z.object({
  priceTotal: z.number().int().positive('Price must be greater than 0'),
  guestCount: z.number().int().min(10, 'Guest count must be at least 10').max(5000, 'Guest count must be at most 5,000'),
  menuDetails: z
    .string()
    .trim()
    .min(1, 'Enter menu details')
    .max(WORKFLOW_CONSTRAINTS.maxMenuDetailsLength),
  inclusions: z
    .string()
    .trim()
    .max(WORKFLOW_CONSTRAINTS.maxInclusionsLength)
    .nullable()
    .optional(),
  exclusions: z
    .string()
    .trim()
    .max(WORKFLOW_CONSTRAINTS.maxExclusionsLength)
    .nullable()
    .optional(),
  additionalCharges: z
    .string()
    .trim()
    .max(WORKFLOW_CONSTRAINTS.maxAdditionalChargesLength)
    .nullable()
    .optional(),
  validUntil: dateField
    .nullable()
    .optional(),
});

export type QuotationPayload = z.infer<typeof quotationPayloadSchema>;

export const quotationActionPayloadSchema = z
  .object({
    action: z.enum(['accept', 'decline']).optional(),
  })
  .default({});

export type QuotationActionPayload = z.infer<typeof quotationActionPayloadSchema>;

export const agreementCancelPayloadSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Enter a cancellation reason')
    .max(WORKFLOW_CONSTRAINTS.maxCancelReasonLength)
    .nullable()
    .optional(),
});

export type AgreementCancelPayload = z.infer<typeof agreementCancelPayloadSchema>;

/** Internal schema used for the generic status-history append helper. */
export const statusHistoryEntitySchema = z.enum([
  'ENQUIRY',
  'QUOTATION',
  'AGREEMENT',
  'CATERER_PROFILE',
]);

export type StatusHistoryEntity = z.infer<typeof statusHistoryEntitySchema>;

export const statusHistoryStatusSchema = z.union([
  z.enum(ENQUIRY_STATUSES),
  z.enum(QUOTATION_STATUSES),
  z.enum(AGREEMENT_STATUSES),
  z.enum(['PENDING_REVIEW', 'APPROVED', 'SUSPENDED']),
]);

export type StatusHistoryStatus = z.infer<typeof statusHistoryStatusSchema>;
