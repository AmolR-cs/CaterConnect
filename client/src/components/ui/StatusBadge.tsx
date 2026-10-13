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

/**
 * Phase J — status badge colors tuned for dark surfaces.
 * Uses CSS variable-based backgrounds from the dark token palette.
 */
const STATUS_CLASSES: Record<string, string> = {
  // Info / neutral active
  SENT:     'bg-[var(--color-info-50)]    text-[var(--color-info)]    border-[var(--color-info)]/30',
  PROPOSED: 'bg-[var(--color-info-50)]    text-[var(--color-info)]    border-[var(--color-info)]/30',
  DRAFT:    'bg-[var(--color-info-50)]    text-[var(--color-info)]    border-[var(--color-info)]/30',
  ACTIVE:   'bg-[var(--color-info-50)]    text-[var(--color-info)]    border-[var(--color-info)]/30',

  // Gold / champagne — viewed/revised states
  VIEWED:   'bg-primary/15              text-primary              border-primary/30',
  REVISED:  'bg-primary/15              text-primary              border-primary/30',

  // Success / teal
  QUOTED:   'bg-[var(--color-success-50)] text-[var(--color-success)] border-[var(--color-success)]/30',
  ACCEPTED: 'bg-[var(--color-success-50)] text-[var(--color-success)] border-[var(--color-success)]/30',

  // Warning / gold-amber
  PENDING:  'bg-[var(--color-warning-50)] text-[var(--color-warning)] border-[var(--color-warning)]/30',
  EXPIRED:  'bg-[var(--color-warning-50)] text-[var(--color-warning)] border-[var(--color-warning)]/30',

  // Danger
  DECLINED:  'bg-[var(--color-danger-50)]  text-[var(--color-danger)]  border-[var(--color-danger)]/30',
  WITHDRAWN: 'bg-[var(--color-danger-50)]  text-[var(--color-danger)]  border-[var(--color-danger)]/30',
  CANCELLED: 'bg-[var(--color-danger-50)]  text-[var(--color-danger)]  border-[var(--color-danger)]/30',

  // Muted / closed
  CLOSED: 'bg-[var(--color-surface-hover)] text-[var(--color-ink-muted)] border-[var(--color-line)]',
};

const DEFAULT_STYLE =
  'bg-[var(--color-surface-hover)] text-[var(--color-ink-muted)] border-[var(--color-line)]';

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
