import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';

import type { EventPayload } from '@caterconnect/shared';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { ApiError } from '../../lib/api';
import { createEvent, fetchEvent, updateEvent } from '../../lib/events';
import type { EventDto } from '../../lib/events';
import { PanelNotice, StatusPanel, WizardLoading } from './WizardStates';
import { WizardProgress } from './WizardProgress';
import { ReviewSummary, StepFields } from './WizardSteps';
import {
  EMPTY_WIZARD_VALUES,
  LAST_WIZARD_STEP,
  WIZARD_STEP_LABELS,
  dateInputBounds,
  firstErrorField,
  fromEvent,
  hasErrors,
  isWizardField,
  stepForField,
  toEventPayload,
  validateAll,
  validateStep,
} from './wizardFields';
import type { WizardErrors, WizardStep, WizardValues } from './wizardFields';

type LoadState =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; event: EventDto | null };

interface Notice {
  tone: 'success' | 'error';
  text: string;
}

function serverErrorsFrom(details: unknown): WizardErrors | null {
  if (!details || typeof details !== 'object') return null;
  const fieldErrors = (details as { fieldErrors?: Record<string, string[]> }).fieldErrors;
  if (!fieldErrors) return null;
  const mapped: WizardErrors = {};
  for (const [field, messages] of Object.entries(fieldErrors)) {
    if (isWizardField(field) && messages.length > 0 && messages[0]) {
      mapped[field] = messages[0];
    }
  }
  return Object.keys(mapped).length > 0 ? mapped : null;
}

export function WizardPage() {
  const { id: idParam } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const parsedId = idParam === undefined ? null : Number(idParam);
  const eventId = parsedId !== null && Number.isInteger(parsedId) && parsedId >= 1 ? parsedId : null;
  const isNew = parsedId === null;
  const invalidId = parsedId !== null && eventId === null;

  const [load, setLoad] = useState<LoadState>(
    isNew ? { phase: 'ready', event: null } : { phase: 'loading' }
  );
  const [values, setValues] = useState<WizardValues>(EMPTY_WIZARD_VALUES);
  const [errors, setErrors] = useState<WizardErrors>({});
  const [step, setStep] = useState<WizardStep>(0);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const dateBounds = useMemo(() => dateInputBounds(new Date()), []);

  // Draft saves hand off to /events/:id/edit; pick the notice up from navigation
  // state via an effect so it works whether or not the wizard remounts.
  useEffect(() => {
    const state = location.state as { wizardNotice?: string } | null;
    if (state?.wizardNotice) {
      setNotice({ tone: 'success', text: state.wizardNotice });
    }
  }, [location.state]);

  useEffect(() => {
    if (isNew) {
      setLoad({ phase: 'ready', event: null });
      setValues(EMPTY_WIZARD_VALUES);
      return;
    }
    if (invalidId) {
      setLoad({ phase: 'error', message: 'This event could not be found.' });
      return;
    }

    const controller = new AbortController();
    setLoad({ phase: 'loading' });
    fetchEvent(eventId as number, controller.signal)
      .then((event) => {
        setLoad({ phase: 'ready', event });
        setValues(fromEvent(event));
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({
          phase: 'error',
          message:
            error instanceof ApiError && error.status === 404
              ? 'This event could not be found — it may have been deleted.'
              : error instanceof ApiError
                ? error.message
                : 'Unable to load this event right now. Please try again.',
        });
      });
    return () => controller.abort();
  }, [eventId, isNew, invalidId]);

  function scrollToTop() {
    const node = topRef.current;
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function updateField(field: keyof WizardValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => (current[field] !== undefined ? { ...current, [field]: undefined } : current));
  }

  function goToStep(target: WizardStep) {
    setStep(target);
    scrollToTop();
  }

  function handleFormSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (submitting) return;

    if (step < LAST_WIZARD_STEP) {
      const stepErrors = validateStep(step, values, new Date());
      setErrors(stepErrors);
      if (!hasErrors(stepErrors)) {
        goToStep((step + 1) as WizardStep);
      }
      return;
    }
    void submitEvent();
  }

  function showSaveError(error: unknown, fallback: string) {
    if (error instanceof ApiError) {
      const mapped = serverErrorsFrom(error.details);
      if (mapped) {
        setErrors(mapped);
        const first = firstErrorField(mapped);
        if (first) goToStep(stepForField(first));
        setNotice({ tone: 'error', text: 'Some details need attention — please review the highlighted fields.' });
        return;
      }
      setNotice({ tone: 'error', text: error.message });
      return;
    }
    setNotice({ tone: 'error', text: fallback });
  }

  async function submitEvent() {
    const allErrors = validateAll(values, new Date());
    setErrors(allErrors);
    const first = firstErrorField(allErrors);
    if (first) {
      goToStep(stepForField(first));
      setNotice({ tone: 'error', text: 'Some requirements are still missing. Complete them, then submit again.' });
      return;
    }

    setNotice(null);
    setSubmitting(true);
    try {
      const payload: EventPayload = { ...toEventPayload(values, new Date()), status: 'ACTIVE' };
      const saved =
        load.phase === 'ready' && load.event
          ? await updateEvent(load.event.id, payload)
          : await createEvent(payload);
      navigate(`/events/${saved.id}/results`);
    } catch (error) {
      showSaveError(error, 'Unable to submit your event right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function saveDraft() {
    if (submitting) return;
    const allErrors = validateAll(values, new Date());
    setErrors(allErrors);
    const incomplete = hasErrors(allErrors);

    setNotice(null);
    setSubmitting(true);
    try {
      const payload = toEventPayload(values, new Date());
      if (load.phase === 'ready' && load.event) {
        const saved = await updateEvent(load.event.id, payload);
        setLoad({ phase: 'ready', event: saved });
        setNotice({
          tone: 'success',
          text: incomplete
            ? 'Draft saved with the details filled in so far — finish the highlighted fields before submitting.'
            : 'Draft saved. Submit when every requirement is filled in.',
        });
      } else {
        const saved = await createEvent({ ...payload, status: 'DRAFT' });
        navigate(`/events/${saved.id}/edit`, {
          replace: true,
          state: {
            wizardNotice: incomplete
              ? 'Draft saved with the details filled in so far — finish the highlighted fields before submitting.'
              : 'Draft saved. You can finish or submit it any time.',
          },
        });
      }
    } catch (error) {
      showSaveError(error, 'Unable to save your draft right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (load.phase === 'loading') return <WizardLoading />;
  if (load.phase === 'error') {
    return (
      <StatusPanel
        heading="Event could not be loaded"
        message={load.message}
        links={[{ to: '/events', label: 'Back to My Events' }]}
      />
    );
  }

  const event = load.event;
  if (event?.status === 'ARCHIVED') {
    return (
      <StatusPanel
        heading="This event is archived"
        message="Archived events can no longer be edited. Its details stay available in your events list."
        links={[{ to: '/events', label: 'Back to My Events' }]}
      />
    );
  }
  const isActiveEdit = event?.status === 'ACTIVE';

  return (
    <div
      className="container-app py-10 sm:py-14"
      style={{ backgroundColor: 'var(--color-bg)' }}
    >
      <div ref={topRef} aria-hidden="true" />
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow">{isNew ? 'New event' : 'Edit event'}</p>
        <h1
          className="heading-display mt-2 text-2xl sm:text-3xl"
          style={{ color: 'var(--color-ink)' }}
        >
          {isNew ? 'Find your caterer' : isActiveEdit ? 'Update your event' : 'Finish your event'}
        </h1>
        {isNew && (
          <p className="mt-2 text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Four short steps. We match you with caterers whose profile fits your requirements —
            you only share your details when you send an enquiry.
          </p>
        )}

        <div className="mt-6">
          <WizardProgress step={step} onStepClick={goToStep} />
        </div>

        {isActiveEdit && event && (
          <div className="mt-6">
            <PanelNotice tone="info">
              This event is submitted. Saving refreshes your matches.{' '}
              <Link to={`/events/${event.id}/results`} className="font-semibold underline">
                View current matches
              </Link>
            </PanelNotice>
          </div>
        )}

        {notice && (
          <div className="mt-6">
            <PanelNotice tone={notice.tone}>{notice.text}</PanelNotice>
          </div>
        )}

        <form
          className="mt-6 rounded-[var(--radius-lg)] p-6 sm:p-8"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-line)',
            boxShadow: 'var(--shadow-card)',
          }}
          onSubmit={handleFormSubmit}
          noValidate
        >
          <h2
            className="text-lg font-semibold"
            style={{ color: 'var(--color-ink)' }}
          >
            {WIZARD_STEP_LABELS[step]}
          </h2>
          <div className="mt-5 flex flex-col gap-5">
            <StepFields
              step={step}
              values={values}
              errors={errors}
              onChange={updateField}
              dateBounds={dateBounds}
            />
            {step === LAST_WIZARD_STEP && (
              <ReviewSummary values={values} onEditStep={goToStep} />
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {step > 0 && (
              <button
                type="button"
                onClick={() => goToStep((step - 1) as WizardStep)}
                disabled={submitting}
                className={buttonClasses('secondary', 'md')}
              >
                Back
              </button>
            )}
            <button type="submit" disabled={submitting} className={buttonClasses('primary', 'md')}>
              {submitting
                ? 'Saving…'
                : step < LAST_WIZARD_STEP
                  ? 'Continue'
                  : isActiveEdit
                    ? 'Save & view recommendations'
                    : 'Submit event'}
            </button>
            {!isActiveEdit && (
              <button
                type="button"
                onClick={() => void saveDraft()}
                disabled={submitting}
                className={buttonClasses('ghost', 'md')}
              >
                Save draft
              </button>
            )}
            <Link
              to="/events"
              className="ml-auto text-sm font-semibold text-primary hover:underline"
            >
              My Events
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
