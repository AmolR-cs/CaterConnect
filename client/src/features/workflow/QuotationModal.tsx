import { Loader2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '../../components/ui/Button';
import { ApiError } from '../../lib/api';
import { createQuotation, reviseQuotation, type QuotationDto } from '../../lib/workflow';

const FOCUSABLE =
  'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface QuotationModalProps {
  enquiryId: number;
  existingQuotation?: QuotationDto | null;
  defaultGuestCount: number;
  customerBudget?: number;
  onClose: () => void;
  onSuccess: (quotation: QuotationDto) => void;
}

const INCLUSION_CHIPS = [
  'Live Counters',
  'Service Staff',
  'Cutlery & Crockery',
  'Mineral Water Bottles',
  'Chaffing Dishes',
  'Buffet Setup',
];

const EXCLUSION_CHIPS = [
  'Venue Tables & Chairs',
  'Alcoholic Drinks',
  '18% GST',
  'Generator / Backup Power',
  'Transportation',
];

export function QuotationModal({
  enquiryId,
  existingQuotation,
  defaultGuestCount,
  customerBudget,
  onClose,
  onSuccess,
}: QuotationModalProps) {
  const isRevision = Boolean(existingQuotation);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [priceTotal, setPriceTotal] = useState<string>(
    existingQuotation ? String(existingQuotation.priceTotal) : ''
  );
  const [guestCount, setGuestCount] = useState<string>(
    existingQuotation ? String(existingQuotation.guestCount) : String(defaultGuestCount || 50)
  );
  const [validUntil, setValidUntil] = useState<string>(
    existingQuotation?.validUntil ?? ''
  );
  const [menuDetails, setMenuDetails] = useState<string>(
    existingQuotation?.menuDetails ?? ''
  );
  const [inclusions, setInclusions] = useState<string>(
    existingQuotation?.inclusions ?? ''
  );
  const [exclusions, setExclusions] = useState<string>(
    existingQuotation?.exclusions ?? ''
  );
  const [additionalCharges, setAdditionalCharges] = useState<string>(
    existingQuotation?.additionalCharges ?? ''
  );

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

  const numPrice = Number(priceTotal);
  const numGuests = Number(guestCount);
  const pricePerPerson = numPrice > 0 && numGuests > 0 ? Math.round(numPrice / numGuests) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!priceTotal || numPrice <= 0) {
      setErrorMessage('Please enter a valid total quotation price.');
      return;
    }
    if (!guestCount || numGuests < 10 || numGuests > 5000) {
      setErrorMessage('Guest count must be between 10 and 5,000.');
      return;
    }
    if (!menuDetails.trim()) {
      setErrorMessage('Please provide menu and catering details.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const payload = {
      priceTotal: numPrice,
      guestCount: numGuests,
      menuDetails: menuDetails.trim(),
      inclusions: inclusions.trim() || undefined,
      exclusions: exclusions.trim() || undefined,
      additionalCharges: additionalCharges.trim() || undefined,
      validUntil: validUntil || undefined,
    };

    try {
      let result: QuotationDto;
      if (isRevision && existingQuotation) {
        result = await reviseQuotation(existingQuotation.id, payload);
      } else {
        result = await createQuotation(enquiryId, payload);
      }
      onSuccess(result);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to save quotation. Please verify the fields.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quotation-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden
      />

      <div
        ref={panelRef}
        className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-pop sm:p-8"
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

        <div className="mb-6">
          <span className="eyebrow">{isRevision ? 'Quotation Revision' : 'Official Proposal'}</span>
          <h2 id="quotation-modal-title" className="font-display text-2xl font-semibold text-ink mt-1">
            {isRevision ? 'Revise Quotation' : 'Prepare Quotation'}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            {isRevision
              ? 'Submitting this revision will supersede the current quotation with an updated offer.'
              : 'Specify your proposed pricing, menu courses, inclusions, and service terms for this customer.'}
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 rounded-[var(--radius-sm)] p-3 text-sm"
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
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="quote-price" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Total Price (₹) *
              </label>
              <div className="relative">
                <input
                  id="quote-price"
                  type="number"
                  min={1}
                  step={1}
                  required
                  placeholder="e.g. 75000"
                  value={priceTotal}
                  onChange={(e) => setPriceTotal(e.target.value)}
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none transition-colors"
                />
              </div>
              {pricePerPerson !== null && (
                <p className="mt-1 text-xs text-secondary font-medium">
                  Approx. ₹{pricePerPerson.toLocaleString('en-IN')}/person
                </p>
              )}
              {/* Customer budget comparison */}
              {pricePerPerson !== null && customerBudget !== undefined && customerBudget > 0 && (
                <p
                  className="mt-1 text-xs font-medium"
                  style={{
                    color: numPrice <= customerBudget ? 'var(--color-success)' : 'var(--color-accent)',
                  }}
                >
                  {numPrice <= customerBudget
                    ? `✓ Within customer budget (₹${customerBudget.toLocaleString('en-IN')})`
                    : `₹${(numPrice - customerBudget).toLocaleString('en-IN')} above customer budget`}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="quote-guests" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Guest Count *
              </label>
              <input
                id="quote-guests"
                type="number"
                min={10}
                max={5000}
                required
                value={guestCount}
                onChange={(e) => setGuestCount(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label htmlFor="quote-valid" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
              Quotation Valid Until (Optional)
            </label>
            <input
              id="quote-valid"
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none transition-colors"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="quote-menu" className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Menu & Food Details *
              </label>
              <span className="text-xs text-ink-muted">{menuDetails.length}/2000</span>
            </div>
            <textarea
              id="quote-menu"
              rows={4}
              maxLength={2000}
              required
              placeholder="List courses, welcome drinks, appetizers, main courses, desserts, live counters…"
              value={menuDetails}
              onChange={(e) => setMenuDetails(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] p-3 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary focus:outline-none transition-colors"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="quote-inclusions" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Inclusions (Optional)
              </label>
              {/* Quick-add chips */}
              <div className="flex flex-wrap gap-1 mb-2">
                {INCLUSION_CHIPS.map((chip) => {
                  const alreadyAdded = inclusions.toLowerCase().includes(chip.toLowerCase());
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        if (!alreadyAdded) {
                          setInclusions((prev) => prev ? `${prev}\n${chip}` : chip);
                        }
                      }}
                      disabled={alreadyAdded}
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-medium border transition-colors"
                      style={{
                        backgroundColor: alreadyAdded ? 'var(--color-surface-hover)' : 'rgba(22,163,74,0.08)',
                        color: alreadyAdded ? 'var(--color-ink-muted)' : 'var(--color-success)',
                        borderColor: alreadyAdded ? 'var(--color-line)' : 'rgba(22,163,74,0.3)',
                        opacity: alreadyAdded ? 0.5 : 1,
                      }}
                    >
                      + {chip}
                    </button>
                  );
                })}
              </div>
              <textarea
                id="quote-inclusions"
                rows={3}
                maxLength={1000}
                placeholder="e.g. Cutlery, service boys, chaffing dishes, cleanup…"
                value={inclusions}
                onChange={(e) => setInclusions(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] p-3 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label htmlFor="quote-exclusions" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Exclusions (Optional)
              </label>
              {/* Quick-add chips */}
              <div className="flex flex-wrap gap-1 mb-2">
                {EXCLUSION_CHIPS.map((chip) => {
                  const alreadyAdded = exclusions.toLowerCase().includes(chip.toLowerCase());
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        if (!alreadyAdded) {
                          setExclusions((prev) => prev ? `${prev}\n${chip}` : chip);
                        }
                      }}
                      disabled={alreadyAdded}
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-medium border transition-colors"
                      style={{
                        backgroundColor: alreadyAdded ? 'var(--color-surface-hover)' : 'rgba(220,38,38,0.06)',
                        color: alreadyAdded ? 'var(--color-ink-muted)' : 'var(--color-danger)',
                        borderColor: alreadyAdded ? 'var(--color-line)' : 'rgba(220,38,38,0.3)',
                        opacity: alreadyAdded ? 0.5 : 1,
                      }}
                    >
                      + {chip}
                    </button>
                  );
                })}
              </div>
              <textarea
                id="quote-exclusions"
                rows={3}
                maxLength={1000}
                placeholder="e.g. Transportation outside municipal limits, water jars, extra hour service…"
                value={exclusions}
                onChange={(e) => setExclusions(e.target.value)}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] p-3 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label htmlFor="quote-charges" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
              Additional Charges (Optional)
            </label>
            <input
              id="quote-charges"
              type="text"
              maxLength={1000}
              placeholder="e.g. 5% GST applicable; ₹5,000 generator charge if power backup required."
              value={additionalCharges}
              onChange={(e) => setAdditionalCharges(e.target.value)}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary focus:outline-none transition-colors"
            />
          </div>

          <div className="pt-3 flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" size={16} />
                  Saving…
                </>
              ) : isRevision ? (
                'Submit Revision'
              ) : (
                'Send Quotation'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
