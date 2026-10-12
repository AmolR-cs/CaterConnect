import type { AgreementCancelPayload, AgreementStatus, UserRole } from '@caterconnect/shared';

import { withTransaction } from '../db/pool.js';
import { conflictError, notFoundError } from '../middleware/errors.js';
import {
  appendStatusHistory,
  findAgreementById,
  findAgreementsByCaterer,
  findAgreementsByCustomer,
  type AgreementRow,
} from '../repositories/enquiries.js';

interface AuthenticatedUser {
  id: number;
  role: UserRole;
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

function toDto(row: AgreementRow): AgreementDto {
  const toIso = (value: Date | string) => (value instanceof Date ? value.toISOString() : value);
  return {
    id: row.id,
    enquiryId: row.enquiry_id,
    quotationId: row.quotation_id,
    customerId: row.customer_id,
    catererId: row.caterer_id,
    finalPrice: row.final_price,
    status: row.status,
    cancelReason: row.cancel_reason,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function assertPartyAccess(agreement: AgreementRow, user: AuthenticatedUser): void {
  const isCustomer = user.role === 'CUSTOMER' && agreement.customer_id === user.id;
  const isCaterer = user.role === 'CATERER' && agreement.caterer_id === user.id;
  if (!isCustomer && !isCaterer) {
    throw notFoundError('Agreement not found.');
  }
}

/** Role-scoped agreement list. */
export async function listAgreements(user: AuthenticatedUser): Promise<AgreementDto[]> {
  const rows =
    user.role === 'CUSTOMER'
      ? await findAgreementsByCustomer(user.id)
      : await findAgreementsByCaterer(user.id);
  return rows.map(toDto);
}

/** Single agreement detail. */
export async function getAgreement(
  user: AuthenticatedUser,
  agreementId: number
): Promise<AgreementDto> {
  const row = await findAgreementById(agreementId);
  if (!row) {
    throw notFoundError('Agreement not found.');
  }
  assertPartyAccess(row, user);
  return toDto(row);
}

/** Either party can cancel an ACCEPTED agreement. The enquiry stays CLOSED. */
export async function cancelAcceptedAgreement(
  user: AuthenticatedUser,
  agreementId: number,
  payload: AgreementCancelPayload
): Promise<AgreementDto> {
  const row = await findAgreementById(agreementId);
  if (!row) {
    throw notFoundError('Agreement not found.');
  }
  assertPartyAccess(row, user);

  if (row.status !== 'ACCEPTED') {
    throw conflictError(`This agreement is already ${row.status.toLowerCase()}.`);
  }

  await withTransaction(async (connection) => {
    const [result] = await connection.query(
      `UPDATE agreements SET status = 'CANCELLED', cancel_reason = ? WHERE id = ? AND status = 'ACCEPTED'`,
      [payload.reason ?? null, agreementId]
    );
    const affected = (result as { affectedRows: number }).affectedRows;
    if (affected === 0) {
      throw conflictError('This agreement has already been cancelled.');
    }

    await appendStatusHistory(
      'AGREEMENT',
      agreementId,
      'ACCEPTED',
      'CANCELLED',
      user.id,
      connection
    );
  });

  return toDto((await findAgreementById(agreementId))!);
}
