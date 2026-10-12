import type { AgreementStatus, EnquiryStatus, QuotationStatus } from '@caterconnect/shared';

export type WorkflowStatus =
  | EnquiryStatus
  | QuotationStatus
  | AgreementStatus
  | 'DRAFT'
  | 'ACTIVE'
  | 'PENDING';

interface StatusBadgeProps {
  status: WorkflowStatus | string;
  className?: string;
}

const STATUS_CLASSES: Record<string, string> = {
  // Info
  SENT: 'border-primary-100 bg-primary-50 text-primary',
  PROPOSED: 'border-primary-100 bg-primary-50 text-primary',
  DRAFT: 'border-primary-100 bg-primary-50 text-primary',
  ACTIVE: 'border-primary-100 bg-primary-50 text-primary',

  // Primary-100 / revised
  VIEWED: 'border-primary-200 bg-primary-100 text-primary-600',
  REVISED: 'border-primary-200 bg-primary-100 text-primary-600',

  // Success
  QUOTED: 'border-secondary-50 bg-secondary-50 text-secondary-600',
  ACCEPTED: 'border-secondary-50 bg-secondary-50 text-secondary-600',

  // Warning
  PENDING: 'border-warning-50 bg-warning-50 text-accent-600',
  EXPIRED: 'border-warning-50 bg-warning-50 text-accent-600',

  // Danger
  DECLINED: 'border-danger-50 bg-danger-50 text-danger',
  WITHDRAWN: 'border-danger-50 bg-danger-50 text-danger',
  CANCELLED: 'border-danger-50 bg-danger-50 text-danger',

  // Muted
  CLOSED: 'border-line bg-canvas text-ink-muted',
};

const DEFAULT_STYLE = 'border-line bg-canvas text-ink-muted';

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const normalized = status.toUpperCase();
  const style = STATUS_CLASSES[normalized] ?? DEFAULT_STYLE;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide uppercase ${style} ${className}`}
    >
      {status}
    </span>
  );
}
