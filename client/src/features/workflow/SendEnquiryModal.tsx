import { CheckCircle2, Loader2, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { Button } from '../../components/ui/Button';
import { ApiError } from '../../lib/api';
import { fetchEvents, type EventDto } from '../../lib/events';
import { stripDemo } from '../../lib/format';
import { createEnquiry } from '../../lib/workflow';

const FOCUSABLE =
  'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface SendEnquiryModalProps {
  catererId: number;
  catererName: string;
  initialEventId?: number;
  onClose: () => void;
  onSuccess?: (enquiryId: number) => void;
}

export function SendEnquiryModal({
  catererId,
  catererName,
  initialEventId,
  onClose,
  onSuccess,
}: SendEnquiryModalProps) {
  const navigate = useNavigate();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [events, setEvents] = useState<EventDto[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(!initialEventId);
  const [selectedEventId, setSelectedEventId] = useState<number | undefined>(initialEventId);
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdEnquiryId, setCreatedEnquiryId] = useState<number | null>(null);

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

  useEffect(() => {
    const controller = new AbortController();
    fetchEvents(controller.signal)
      .then((data) => {
        const activeEvents = data.filter((e) => e.status === 'ACTIVE');
        setEvents(activeEvents);
        if (!initialEventId && activeEvents.length > 0) {
          setSelectedEventId(activeEvents[0].id);
        }
      })
      .catch(() => {
        // Failed to load events
      })
      .finally(() => {
        setLoadingEvents(false);
      });

    return () => controller.abort();
  }, [initialEventId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId) {
      setErrorMessage('Please select an event for your enquiry.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const created = await createEnquiry({
        eventId: selectedEventId,
        catererId,
        message: message.trim() || undefined,
      });

      setCreatedEnquiryId(created.id);
      if (onSuccess) {
        onSuccess(created.id);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to send enquiry. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="enquiry-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden
      />

      <div
        ref={panelRef}
        className="relative z-10 w-full max-w-lg rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-pop sm:p-8"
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

        {createdEnquiryId ? (
          <div className="text-center py-4">
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-full mb-4"
              style={{ backgroundColor: 'var(--color-success-50)', color: 'var(--color-success)' }}
            >
              <CheckCircle2 size={32} strokeWidth={2} />
            </div>
            <h3 id="enquiry-modal-title" className="font-display text-xl font-semibold text-ink">
              Enquiry Sent Successfully!
            </h3>
            <p className="mt-2 text-sm text-ink-muted">
              Your requirements have been sent to <strong className="text-ink">{stripDemo(catererName)}</strong>.
              They will review your event and prepare a quotation.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                variant="primary"
                onClick={() => {
                  onClose();
                  navigate(`/enquiries/${createdEnquiryId}`);
                }}
              >
                View Enquiry Details
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-5">
              <span className="eyebrow">Direct Contact</span>
              <h2 id="enquiry-modal-title" className="font-display text-xl font-semibold text-ink mt-1">
                Send Enquiry to {stripDemo(catererName)}
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Connect directly to discuss menu options, pricing, and event availability.
              </p>
            </div>

            {loadingEvents ? (
              <div className="flex items-center justify-center py-8 text-ink-muted gap-2 text-sm">
                <Loader2 className="animate-spin text-primary" size={20} />
                Loading your events…
              </div>
            ) : events.length === 0 && !initialEventId ? (
              <div className="rounded-[var(--radius-sm)] border border-line bg-[var(--color-surface)] p-4 text-center">
                <p className="text-sm text-ink-muted">
                  You need an active event before sending an enquiry to a caterer.
                </p>
                <div className="mt-4">
                  <Link
                    to="/events/new"
                    className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] bg-primary px-4 text-sm font-semibold text-canvas hover:bg-primary-hover shadow-soft transition-all"
                    onClick={onClose}
                  >
                    Create New Event
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-[var(--radius-sm)] p-3 text-sm"
                    style={{
                      backgroundColor: 'var(--color-danger-50)',
                      color: 'var(--color-danger)',
                      border: '1px solid rgba(224, 82, 82, 0.3)',
                    }}
                  >
                    {errorMessage}
                    {errorMessage.includes('already sent') && (
                      <div className="mt-2">
                        <Link
                          to="/enquiries"
                          onClick={onClose}
                          className="font-semibold underline hover:text-ink"
                        >
                          View your enquiries
                        </Link>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="enquiry-event-select" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                    Select Event
                  </label>
                  {initialEventId && selectedEvent ? (
                    <div className="rounded-[var(--radius-sm)] border border-line bg-[var(--color-surface)] p-3 text-sm">
                      <p className="font-semibold text-ink">
                        {selectedEvent.eventType} in {selectedEvent.city}
                      </p>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {selectedEvent.guestCount} guests • {selectedEvent.cuisine} cuisine • Budget ₹{selectedEvent.maxBudget?.toLocaleString('en-IN')}
                      </p>
                    </div>
                  ) : (
                    <select
                      id="enquiry-event-select"
                      value={selectedEventId ?? ''}
                      onChange={(e) => setSelectedEventId(Number(e.target.value))}
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none transition-colors"
                      required
                    >
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.eventType} — {ev.city} ({ev.guestCount} guests, {ev.eventDate})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="enquiry-message" className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Message (Optional)
                    </label>
                    <span className="text-xs text-ink-muted">
                      {message.length}/2000
                    </span>
                  </div>
                  <textarea
                    id="enquiry-message"
                    rows={4}
                    maxLength={2000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Provide details about your venue, special dietary requirements, or preferences…"
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] p-3 text-sm text-ink placeholder:text-ink-muted/50 focus:border-primary focus:outline-none transition-colors"
                  />
                </div>

                <div className="pt-2 flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
                  <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="animate-spin" size={16} />
                        Sending…
                      </>
                    ) : (
                      <>
                        <Send size={16} />
                        Send Enquiry
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
