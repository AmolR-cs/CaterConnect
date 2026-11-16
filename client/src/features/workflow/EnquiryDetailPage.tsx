import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  History,
  Info,
  Loader2,
  Utensils,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { stripDemo } from '../../lib/format';
import {
  acceptQuotation,
  addNegotiationNote,
  declineQuotation,
  fetchEnquiry,
  updateEnquiryStatus,
  type EnquiryDetail,
  type QuotationDto,
} from '../../lib/workflow';
import { CancelAgreementModal } from './CancelAgreementModal';
import { NegotiationThread } from './NegotiationThread';
import { QuotationModal } from './QuotationModal';

function formatDisplayDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function EnquiryDetailPage() {
  const { id } = useParams();
  const enquiryId = Number(id);
  const { user } = useAuth();

  const [enquiry, setEnquiry] = useState<EnquiryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [quotationModalOpen, setQuotationModalOpen] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState<QuotationDto | null>(null);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [revisionBudget, setRevisionBudget] = useState('');
  const [revisionNote, setRevisionNote] = useState('');

  // Action feedback
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    if (!Number.isInteger(enquiryId) || enquiryId < 1) {
      setError('Invalid enquiry identifier.');
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchEnquiry(enquiryId, controller.signal)
      .then((data) => {
        setEnquiry(data);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError) {
          setError(err.status === 404 ? 'Enquiry not found.' : err.message);
        } else {
          setError('Failed to load enquiry.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [enquiryId, reloadKey]);

  if (loading) {
    return (
      <div className="container-app py-16 text-center">
        <Loader2 className="mx-auto animate-spin text-primary" size={32} />
        <p className="mt-3 text-sm text-ink-muted">Loading enquiry details…</p>
      </div>
    );
  }

  if (error || !enquiry) {
    return (
      <div className="container-app max-w-xl py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger-50 text-danger mb-4">
          <AlertCircle size={24} />
        </div>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {error ?? 'Enquiry Not Available'}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          The requested enquiry could not be found or you do not have permission to view it.
        </p>
        <div className="mt-6">
          <Link
            to="/enquiries"
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Back to Enquiries
          </Link>
        </div>
      </div>
    );
  }

  const isCustomer = user?.role === 'CUSTOMER';
  const isCaterer = user?.role === 'CATERER';
  const isOpen = !['WITHDRAWN', 'CLOSED', 'DECLINED'].includes(enquiry.status);

  // Quotation breakdown
  const currentQuotation = enquiry.quotations.find((q) => q.isCurrent) ?? enquiry.quotations[0];
  const supersededQuotations = enquiry.quotations.filter((q) => q.id !== currentQuotation?.id);

  const handleWithdraw = async () => {
    if (!window.confirm('Are you sure you want to withdraw this enquiry?')) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await updateEnquiryStatus(enquiry.id, { status: 'WITHDRAWN' });
      setActionSuccess('Enquiry withdrawn successfully.');
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to withdraw enquiry.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeclineEnquiry = async () => {
    if (!window.confirm('Decline this enquiry? This action cannot be undone.')) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await updateEnquiryStatus(enquiry.id, { status: 'DECLINED' });
      setActionSuccess('Enquiry declined.');
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to decline enquiry.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCloseEnquiry = async () => {
    if (!window.confirm('Close this enquiry?')) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await updateEnquiryStatus(enquiry.id, { status: 'CLOSED' });
      setActionSuccess('Enquiry marked as closed.');
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to close enquiry.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAcceptQuotation = async (quoteId: number) => {
    if (
      !window.confirm(
        'Accept this quotation? This will create an agreement record and close the enquiry.'
      )
    ) {
      return;
    }
    setActionLoading(true);
    setActionError(null);
    try {
      await acceptQuotation(quoteId);
      setActionSuccess('Quotation accepted! Agreement created successfully.');
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to accept quotation.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeclineQuotation = async (quoteId: number) => {
    if (!window.confirm('Decline this quotation? You can still negotiate or request revisions.')) {
      return;
    }
    setActionLoading(true);
    setActionError(null);
    try {
      await declineQuotation(quoteId);
      setActionSuccess('Quotation declined. You can continue discussion below.');
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to decline quotation.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRequestRevision = async () => {
    if (!revisionNote.trim() && !revisionBudget.trim()) {
      setActionError('Please provide a revised budget or notes before submitting.');
      return;
    }
    setActionLoading(true);
    setActionError(null);
    try {
      const budgetPart = revisionBudget.trim()
        ? `Suggested Budget: ₹${revisionBudget.trim()}`
        : '';
      const notePart = revisionNote.trim() ? revisionNote.trim() : '';
      const message = [
        '[Revision Request]',
        budgetPart,
        notePart,
      ]
        .filter(Boolean)
        .join(' | ');
      const newNote = await addNegotiationNote(enquiry.id, { body: message });
      setEnquiry((prev) =>
        prev ? { ...prev, notes: [...prev.notes, newNote] } : prev
      );
      setActionSuccess('Revision request sent to the caterer via the discussion thread.');
      setRevisionModalOpen(false);
      setRevisionBudget('');
      setRevisionNote('');
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to send revision request.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="container-app py-10 sm:py-12 max-w-4xl space-y-8">
      {/* Top navigation */}
      <div>
        <Link
          to="/enquiries"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={16} strokeWidth={2} />
          Back to all enquiries
        </Link>
      </div>

      {/* Booking Lifecycle Stepper */}
      {(() => {
        const steps = [
          { key: 'received', label: 'Enquiry Received' },
          { key: 'quoted', label: 'Quotation Prepared' },
          { key: 'negotiation', label: 'Negotiation' },
          { key: 'confirmed', label: 'Confirmed Booking' },
        ] as const;

        let activeIndex = 0;
        if (['ACCEPTED'].includes(enquiry.status) || enquiry.agreement) {
          activeIndex = 3;
        } else if (enquiry.notes.length > 0 && currentQuotation) {
          activeIndex = 2;
        } else if (currentQuotation || enquiry.status === 'QUOTED') {
          activeIndex = 1;
        }

        return (
          <nav
            aria-label="Booking lifecycle"
            className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-4 shadow-card"
          >
            <div className="flex items-center justify-between">
              {steps.map((step, i) => (
                <div key={step.key} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors"
                      style={{
                        backgroundColor: i <= activeIndex
                          ? 'var(--color-primary)'
                          : 'var(--color-surface-hover)',
                        color: i <= activeIndex
                          ? 'var(--color-canvas)'
                          : 'var(--color-ink-muted)',
                      }}
                    >
                      {i < activeIndex ? <Check size={14} /> : i + 1}
                    </div>
                    <span
                      className="text-[10px] font-semibold text-center max-w-[80px] leading-tight"
                      style={{
                        color: i <= activeIndex
                          ? 'var(--color-primary)'
                          : 'var(--color-ink-muted)',
                      }}
                    >
                      {step.label}
                    </span>
                  </div>
                  {i < steps.length - 1 && (
                    <div
                      className="flex-1 h-0.5 mx-2 rounded-full"
                      style={{
                        backgroundColor: i < activeIndex
                          ? 'var(--color-primary)'
                          : 'var(--color-line)',
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          </nav>
        );
      })()}

      {/* Main Header */}
      <section className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-card sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="eyebrow">Enquiry #{enquiry.id}</span>
              <StatusBadge status={enquiry.status} />
            </div>
            <h1 className="heading-display text-2xl sm:text-3xl">
              {isCustomer ? stripDemo(enquiry.catererBusinessName) : stripDemo(enquiry.customerName)}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              {isCustomer ? (
                <>Enquiry sent to <Link to={`/caterers/${enquiry.catererId}`} className="font-semibold text-ink hover:underline">{stripDemo(enquiry.catererBusinessName)}</Link></>
              ) : (
                <>Enquiry from customer <strong className="text-ink">{stripDemo(enquiry.customerName)}</strong></>
              )}
            </p>
          </div>

          {/* Quick status actions */}
          <div className="flex flex-wrap items-center gap-2">
            {isCustomer && (enquiry.status === 'SENT' || enquiry.status === 'VIEWED') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleWithdraw}
                disabled={actionLoading}
              >
                Withdraw Enquiry
              </Button>
            )}
            {isCaterer && (enquiry.status === 'SENT' || enquiry.status === 'VIEWED') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDeclineEnquiry}
                disabled={actionLoading}
              >
                Decline Enquiry
              </Button>
            )}
            {isCaterer && enquiry.status === 'QUOTED' && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCloseEnquiry}
                disabled={actionLoading}
              >
                Close Enquiry
              </Button>
            )}
          </div>
        </div>

        {/* Global Feedback messages */}
        {actionSuccess && (
          <div
            role="status"
            className="mt-4 rounded-[var(--radius-sm)] border border-secondary/30 bg-secondary-50 p-3 text-sm text-secondary flex items-center justify-between"
          >
            <span>{actionSuccess}</span>
            <button
              type="button"
              onClick={() => setActionSuccess(null)}
              className="text-xs font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="mt-4 rounded-[var(--radius-sm)] border border-danger/30 bg-danger-50 p-3 text-sm text-danger flex items-center justify-between"
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-xs font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Event Requirements Snapshot */}
        <div className="mt-6 pt-6 border-t border-line/60">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
            Event Snapshot
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm bg-[var(--color-surface)] p-4 rounded-[var(--radius-sm)] border border-line">
            <div>
              <span className="block text-xs text-ink-muted">Event Type</span>
              <span className="font-semibold text-ink">{enquiry.event.eventType}</span>
            </div>
            <div>
              <span className="block text-xs text-ink-muted">Event Date</span>
              <span className="font-semibold text-ink">{enquiry.event.eventDate}</span>
            </div>
            <div>
              <span className="block text-xs text-ink-muted">City / Location</span>
              <span className="font-semibold text-ink">{enquiry.event.city}</span>
            </div>
            <div>
              <span className="block text-xs text-ink-muted">Guest Count</span>
              <span className="font-semibold text-ink">{enquiry.event.guestCount} guests</span>
            </div>
            <div>
              <span className="block text-xs text-ink-muted">Cuisine</span>
              <span className="font-semibold text-ink">{enquiry.event.cuisine}</span>
            </div>
            <div>
              <span className="block text-xs text-ink-muted">Meal Type</span>
              <span className="font-semibold text-ink">{enquiry.event.mealType}</span>
            </div>
            <div>
              <span className="block text-xs text-ink-muted">Customer Budget</span>
              <span className="font-semibold text-primary">₹{enquiry.event.maxBudget.toLocaleString('en-IN')}</span>
            </div>
            <div>
              <span className="block text-xs text-ink-muted">Per-Person Budget</span>
              <span className="font-semibold text-ink">
                ₹{Math.round(enquiry.event.maxBudget / enquiry.event.guestCount).toLocaleString('en-IN')}/person
              </span>
            </div>
          </div>

          {enquiry.message && (
            <div className="mt-4 rounded-[var(--radius-sm)] bg-[var(--color-surface)] border border-line/70 p-3.5 text-sm">
              <span className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                Customer Message
              </span>
              <p className="text-ink whitespace-pre-line">{enquiry.message}</p>
            </div>
          )}
        </div>
      </section>

      {/* Agreement Banner (when accepted or cancelled) */}
      {enquiry.agreement && (
        <section
          aria-labelledby="agreement-heading"
          className={`rounded-[var(--radius-lg)] border p-6 shadow-card sm:p-8 ${
            enquiry.agreement.status === 'ACCEPTED'
              ? 'border-primary/30 bg-[var(--color-surface-raised)]'
              : 'border-danger/30 bg-danger-50/40'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="eyebrow">Confirmed Agreement #{enquiry.agreement.id}</span>
                <StatusBadge status={enquiry.agreement.status} />
              </div>
              <h2 id="agreement-heading" className="font-display text-2xl font-semibold text-ink">
                {enquiry.agreement.status === 'ACCEPTED'
                  ? 'Agreement Accepted'
                  : 'Agreement Cancelled'}
              </h2>
              <p className="text-sm text-ink-muted mt-1">
                Final agreed price: <strong className="text-ink font-semibold">₹{enquiry.agreement.finalPrice.toLocaleString('en-IN')}</strong>
              </p>
            </div>

            {enquiry.agreement.status === 'ACCEPTED' && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setCancelModalOpen(true)}
              >
                Cancel Agreement
              </Button>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-line/40 text-xs text-ink-muted flex items-center gap-2">
            <Info size={14} className="shrink-0 text-primary" />
            <span>
              This agreement records the mutually accepted quotation terms in CaterConnect.
            </span>
          </div>
        </section>
      )}

      {/* Quotations Section */}
      <section
        aria-labelledby="quotation-heading"
        className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-card sm:p-8"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h2 id="quotation-heading" className="font-display text-xl font-semibold text-ink">
              Catering Quotation
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              {currentQuotation
                ? 'Official offer prepared by the catering business for this event.'
                : 'No quotation has been sent yet.'}
            </p>
          </div>

          {/* Caterer Initial Quote CTA */}
          {isCaterer && !currentQuotation && isOpen && (
            <Button
              variant="primary"
              onClick={() => {
                setEditingQuotation(null);
                setQuotationModalOpen(true);
              }}
            >
              Send Initial Quotation
            </Button>
          )}
        </div>

        {currentQuotation ? (
          <div className="space-y-6">
            <div className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface)] p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Quote #{currentQuotation.id}
                    </span>
                    <StatusBadge status={currentQuotation.status} />
                    {currentQuotation.revisesId && (
                      <span className="text-xs text-primary font-medium">
                        (Revises #{currentQuotation.revisesId})
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="font-display text-3xl font-bold text-primary">
                      ₹{currentQuotation.priceTotal.toLocaleString('en-IN')}
                    </span>
                    <span className="text-sm text-ink-muted">
                      (₹{Math.round(currentQuotation.priceTotal / currentQuotation.guestCount).toLocaleString('en-IN')}/plate for {currentQuotation.guestCount} guests)
                    </span>
                  </div>
                </div>

                {/* Caterer Revise CTA */}
                {isCaterer && currentQuotation.status === 'SENT' && isOpen && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingQuotation(currentQuotation);
                      setQuotationModalOpen(true);
                    }}
                  >
                    Revise Quotation
                  </Button>
                )}
              </div>

              {currentQuotation.validUntil && (
                <div className="mt-3 text-xs text-ink-muted flex items-center gap-1.5">
                  <Calendar size={13} className="text-primary" />
                  <span>Valid until: <strong>{formatDisplayDate(currentQuotation.validUntil)}</strong></span>
                </div>
              )}

              {/* Menu Details */}
              <div className="mt-5 border-t border-line/60 pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                  Proposed Menu & Service Details
                </h3>
                <p className="text-sm text-ink whitespace-pre-line leading-relaxed bg-[var(--color-surface-raised)] p-3.5 rounded-[var(--radius-sm)] border border-line">
                  {currentQuotation.menuDetails}
                </p>
              </div>

              {/* Inclusions & Exclusions */}
              {(currentQuotation.inclusions || currentQuotation.exclusions) && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
                  {currentQuotation.inclusions && (
                    <div className="bg-[var(--color-surface-raised)] p-3 rounded-[var(--radius-sm)] border border-line">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-secondary mb-1">
                        Inclusions
                      </span>
                      <p className="text-ink whitespace-pre-line text-xs">{currentQuotation.inclusions}</p>
                    </div>
                  )}
                  {currentQuotation.exclusions && (
                    <div className="bg-[var(--color-surface-raised)] p-3 rounded-[var(--radius-sm)] border border-line">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-danger mb-1">
                        Exclusions
                      </span>
                      <p className="text-ink whitespace-pre-line text-xs">{currentQuotation.exclusions}</p>
                    </div>
                  )}
                </div>
              )}

              {currentQuotation.additionalCharges && (
                <div className="mt-3 text-xs text-ink-muted bg-[var(--color-surface-raised)] p-2.5 rounded-[var(--radius-sm)] border border-line">
                  <strong className="text-ink">Additional Charges:</strong> {currentQuotation.additionalCharges}
                </div>
              )}

              {/* Customer Acceptance Actions */}
              {isCustomer && currentQuotation.status === 'SENT' && isOpen && (
                <div className="mt-6 border-t border-line/60 pt-4 flex flex-col sm:flex-row gap-3 sm:justify-end">
                  <Button
                    variant="ghost"
                    onClick={() => handleDeclineQuotation(currentQuotation.id)}
                    disabled={actionLoading}
                  >
                    Decline Quotation
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setRevisionBudget('');
                      setRevisionNote('');
                      setRevisionModalOpen(true);
                    }}
                    disabled={actionLoading}
                  >
                    Request Revision
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => handleAcceptQuotation(currentQuotation.id)}
                    disabled={actionLoading}
                  >
                    Accept Quotation
                  </Button>
                </div>
              )}
            </div>

            {/* Revision History Accordion */}
            {supersededQuotations.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowHistory((prev) => !prev)}
                  className="flex items-center gap-2 text-xs font-semibold text-primary hover:underline"
                >
                  <History size={14} />
                  {showHistory ? 'Hide' : 'Show'} previous revisions ({supersededQuotations.length})
                </button>

                {showHistory && (
                  <div className="mt-3 space-y-3">
                    {supersededQuotations.map((sq) => (
                      <div
                        key={sq.id}
                        className="p-3.5 rounded-[var(--radius-sm)] border border-line bg-[var(--color-surface)] text-xs text-ink-muted"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-ink">Revision #{sq.id}</span>
                          <StatusBadge status={sq.status} />
                        </div>
                        <p>Proposed Price: ₹{sq.priceTotal.toLocaleString('en-IN')} for {sq.guestCount} guests</p>
                        <p className="mt-1 line-clamp-2 text-ink/80">{sq.menuDetails}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="py-8 text-center rounded-[var(--radius-sm)] border border-dashed border-line bg-[var(--color-surface)]">
            <Utensils size={32} className="mx-auto text-ink-muted/40 mb-2" />
            <p className="text-sm font-medium text-ink">
              {isCustomer
                ? 'Awaiting quotation proposal'
                : 'No quotation prepared yet'}
            </p>
            <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
              {isCustomer
                ? 'The caterer will review your event snapshot and submit a detailed menu & price quotation.'
                : 'Click "Send Initial Quotation" above to prepare your proposed menu and pricing.'}
            </p>
          </div>
        )}
      </section>

      {/* Negotiation Note Thread */}
      <NegotiationThread
        enquiryId={enquiry.id}
        notes={enquiry.notes}
        currentUserId={user?.id ?? 0}
        isOpen={isOpen}
        onNoteAdded={(newNote) => {
          setEnquiry((prev) => (prev ? { ...prev, notes: [...prev.notes, newNote] } : prev));
        }}
      />

      {/* Modals */}
      {quotationModalOpen && (
        <QuotationModal
          enquiryId={enquiry.id}
          existingQuotation={editingQuotation}
          defaultGuestCount={enquiry.event.guestCount}
          customerBudget={enquiry.event.maxBudget}
          onClose={() => setQuotationModalOpen(false)}
          onSuccess={() => {
            setActionSuccess('Quotation submitted successfully.');
            reload();
          }}
        />
      )}

      {cancelModalOpen && enquiry.agreement && (
        <CancelAgreementModal
          agreementId={enquiry.agreement.id}
          onClose={() => setCancelModalOpen(false)}
          onSuccess={() => {
            setActionSuccess('Agreement cancelled.');
            reload();
          }}
        />
      )}

      {/* Request Revision Modal */}
      {revisionModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="revision-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setRevisionModalOpen(false)}
          />
          <div
            className="relative w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-pop"
          >
            <h2
              id="revision-modal-title"
              className="font-display text-xl font-semibold text-ink mb-1"
            >
              Request a Revision
            </h2>
            <p className="text-sm text-ink-muted mb-5">
              Your request will be posted to the caterer in the discussion thread below.
            </p>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="revision-budget"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Suggested Budget (₹ per plate) — optional
                </label>
                <input
                  id="revision-budget"
                  type="number"
                  min={0}
                  className="input-base"
                  placeholder="e.g. 350"
                  value={revisionBudget}
                  onChange={(e) => setRevisionBudget(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="revision-note"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Notes / Requests <span className="text-danger">*</span>
                </label>
                <textarea
                  id="revision-note"
                  rows={4}
                  className="input-base resize-none"
                  placeholder="Describe what you'd like changed (menu items, service style, portion sizes…)"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                />
              </div>
            </div>

            {actionError && (
              <p
                role="alert"
                className="mt-3 text-sm"
                style={{ color: 'var(--color-danger)' }}
              >
                {actionError}
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
              <Button
                variant="ghost"
                onClick={() => setRevisionModalOpen(false)}
                disabled={actionLoading}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleRequestRevision}
                disabled={actionLoading || (!revisionNote.trim() && !revisionBudget.trim())}
              >
                {actionLoading ? 'Sending…' : 'Send Revision Request'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
