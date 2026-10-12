import type {
  AgreementCancelPayload,
  AgreementStatus,
  EnquiryPayload,
  EnquiryStatus,
  EnquiryStatusPayload,
  NegotiationNotePayload,
  QuotationPayload,
  QuotationStatus,
} from '@caterconnect/shared';

import { api } from './api';

export interface EnquiryListItem {
  id: number;
  status: EnquiryStatus;
  message: string | null;
  createdAt: string;
  updatedAt: string;
  customerId: number;
  customerName: string;
  catererId: number;
  catererBusinessName: string;
  event: {
    id: number;
    eventType: string;
    eventDate: string;
    city: string;
    guestCount: number;
    cuisine: string;
    mealType: string;
    maxBudget: number;
  };
}

export interface NegotiationNoteDto {
  id: number;
  enquiryId: number;
  authorId: number;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface QuotationDto {
  id: number;
  enquiryId: number;
  priceTotal: number;
  guestCount: number;
  menuDetails: string;
  inclusions: string | null;
  exclusions: string | null;
  additionalCharges: string | null;
  validUntil: string | null;
  status: QuotationStatus;
  revisesId: number | null;
  isCurrent: boolean;
  createdAt: string;
}

export interface AgreementSummary {
  id: number;
  quotationId: number;
  finalPrice: number;
  status: AgreementStatus;
  createdAt: string;
}

export interface EnquiryDetail extends EnquiryListItem {
  notes: NegotiationNoteDto[];
  quotations: QuotationDto[];
  agreement: AgreementSummary | null;
}

export interface AgreementDto {
  id: number;
  enquiryId: number;
  quotationId: number;
  customerId: number;
  catererId: number;
  finalPrice: number;
  status: AgreementStatus;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Lists all enquiries for the authenticated user (role-scoped). */
export function fetchEnquiries(signal?: AbortSignal): Promise<EnquiryListItem[]> {
  return api<EnquiryListItem[]>('/api/enquiries', { signal });
}

/** Fetches full detail for one enquiry (party access checked on server). */
export function fetchEnquiry(id: number, signal?: AbortSignal): Promise<EnquiryDetail> {
  return api<EnquiryDetail>(`/api/enquiries/${id}`, { signal });
}

/** Customer submits an enquiry for an active event to a caterer. */
export function createEnquiry(payload: EnquiryPayload): Promise<EnquiryListItem> {
  return api<EnquiryListItem>('/api/enquiries', {
    method: 'POST',
    body: payload,
  });
}

/** Updates enquiry status (e.g. WITHDRAWN by customer or DECLINED/CLOSED by caterer). */
export function updateEnquiryStatus(
  id: number,
  payload: EnquiryStatusPayload
): Promise<EnquiryListItem> {
  return api<EnquiryListItem>(`/api/enquiries/${id}/status`, {
    method: 'POST',
    body: payload,
  });
}

/** Appends a negotiation note to an enquiry thread. */
export function addNegotiationNote(
  enquiryId: number,
  payload: NegotiationNotePayload
): Promise<NegotiationNoteDto> {
  return api<NegotiationNoteDto>(`/api/enquiries/${enquiryId}/notes`, {
    method: 'POST',
    body: payload,
  });
}

/** Fetches the quotation chain for an enquiry. */
export function fetchQuotations(
  enquiryId: number,
  signal?: AbortSignal
): Promise<QuotationDto[]> {
  return api<QuotationDto[]>(`/api/enquiries/${enquiryId}/quotations`, { signal });
}

/** Caterer creates an initial quotation for an open enquiry. */
export function createQuotation(
  enquiryId: number,
  payload: QuotationPayload
): Promise<QuotationDto> {
  return api<QuotationDto>(`/api/enquiries/${enquiryId}/quotations`, {
    method: 'POST',
    body: payload,
  });
}

/** Caterer revises an existing quotation. */
export function reviseQuotation(
  quotationId: number,
  payload: QuotationPayload
): Promise<QuotationDto> {
  return api<QuotationDto>(`/api/quotations/${quotationId}/revise`, {
    method: 'POST',
    body: payload,
  });
}

/** Customer accepts a quotation, atomically generating an agreement. */
export function acceptQuotation(
  quotationId: number
): Promise<{ agreementId?: number }> {
  return api<{ agreementId?: number }>(`/api/quotations/${quotationId}/accept`, {
    method: 'POST',
    body: { action: 'accept' },
  });
}

/** Customer declines a quotation. */
export function declineQuotation(
  quotationId: number
): Promise<{ declined: boolean }> {
  return api<{ declined: boolean }>(`/api/quotations/${quotationId}/decline`, {
    method: 'POST',
    body: { action: 'decline' },
  });
}

/** Lists agreements for the authenticated user (role-scoped). */
export function fetchAgreements(signal?: AbortSignal): Promise<AgreementDto[]> {
  return api<AgreementDto[]>('/api/agreements', { signal });
}

/** Fetches single agreement detail. */
export function fetchAgreement(id: number, signal?: AbortSignal): Promise<AgreementDto> {
  return api<AgreementDto>(`/api/agreements/${id}`, { signal });
}

/** Cancels an accepted agreement with reason note. */
export function cancelAgreement(
  id: number,
  payload: AgreementCancelPayload
): Promise<AgreementDto> {
  return api<AgreementDto>(`/api/agreements/${id}/cancel`, {
    method: 'POST',
    body: payload,
  });
}
