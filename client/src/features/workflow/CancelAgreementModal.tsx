import { AlertTriangle, Loader2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '../../components/ui/Button';
import { ApiError } from '../../lib/api';
import { cancelAgreement } from '../../lib/workflow';

const FOCUSABLE =
  'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface CancelAgreementModalProps {
  agreementId: number;
  onClose: () => void;
  onSuccess: () => void;
}

export function CancelAgreementModal({
  agreementId,
  onClose,
  onSuccess,
}: CancelAgreementModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setErrorMessage('Please provide a reason for cancelling this agreement.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await cancelAgreement(agreementId, { reason: reason.trim() });
      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to cancel agreement. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden
      />

      <div
        ref={panelRef}
        className="relative z-10 w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-pop sm:p-8"
      >
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-5 right-5 inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-[var(--color-surface-hover)] hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X size={18} strokeWidth={2} />
        </button>

        <div className="flex items-start gap-3 mb-4">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--color-danger-50)', color: 'var(--color-danger)' }}
          >
            <AlertTriangle size={20} strokeWidth={2} />
          </div>
          <div>
            <h2 id="cancel-modal-title" className="font-display text-xl font-semibold text-ink">
              Cancel Agreement
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Agreement #{agreementId}
            </p>
          </div>
        </div>

        <p className="text-sm text-ink-muted mb-4">
          Cancelling an agreement is permanent and records an immutable record in the status history.
          Please provide a reason for your records and the other party.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 rounded-[var(--radius-sm)] p-3 text-sm"
            style={{
              backgroundColor: 'var(--color-danger-50)',
              color: 'var(--color-danger)',
              border: '1px solid rgba(224, 82, 82, 0.3)',
            }}
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="cancel-reason" className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Cancellation Reason *
              </label>
              <span className="text-xs text-ink-muted">{reason.length}/500</span>
            </div>
            <textarea
              id="cancel-reason"
              rows={3}
              maxLength={500}
              required
              placeholder="e.g. Event venue unavailable, schedule conflict, budget adjusted…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] p-3 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary focus:outline-none transition-colors"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Keep Agreement
            </Button>
            <Button type="submit" variant="danger" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" size={16} />
                  Cancelling…
                </>
              ) : (
                'Confirm Cancellation'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
