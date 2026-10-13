import { Pencil } from 'lucide-react';

import {
  CITIES,
  CUISINES,
  EVENT_CONSTRAINTS,
  EVENT_TYPES,
  MEAL_TYPES,
} from '@caterconnect/shared';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { formatEventDate, formatNumber, formatRupees } from '../../lib/events';
import { SelectField, TextAreaField, TextField } from './fields';
import { parseWholeNumber } from './wizardFields';
import type { WizardErrors, WizardStep, WizardValues } from './wizardFields';

interface StepFieldsProps {
  step: WizardStep;
  values: WizardValues;
  errors: WizardErrors;
  onChange: (field: keyof WizardValues, value: string) => void;
  dateBounds: { min: string; max: string };
}

export function StepFields({ step, values, errors, onChange, dateBounds }: StepFieldsProps) {
  if (step === 0) {
    return (
      <>
        <SelectField
          id="wizard-event-type"
          label="Event type"
          value={values.eventType}
          onChange={(value) => onChange('eventType', value)}
          options={EVENT_TYPES}
          placeholder="Select event type"
          error={errors.eventType}
          hint="The kind of function you are planning."
        />
        <TextField
          id="wizard-event-date"
          label="Event date"
          type="date"
          value={values.eventDate}
          onChange={(value) => onChange('eventDate', value)}
          min={dateBounds.min}
          max={dateBounds.max}
          error={errors.eventDate}
          hint="Some caterers need advance notice, so later dates may match more options."
        />
      </>
    );
  }

  if (step === 1) {
    return (
      <>
        <SelectField
          id="wizard-city"
          label="Event city"
          value={values.city}
          onChange={(value) => onChange('city', value)}
          options={CITIES}
          placeholder="Select city"
          error={errors.city}
          hint="Where the event will take place."
        />
        <TextField
          id="wizard-guest-count"
          label="Number of guests"
          type="number"
          inputMode="numeric"
          value={values.guestCount}
          onChange={(value) => onChange('guestCount', value)}
          min={EVENT_CONSTRAINTS.minGuests}
          max={EVENT_CONSTRAINTS.maxGuests}
          error={errors.guestCount}
          hint={`Between ${formatNumber(EVENT_CONSTRAINTS.minGuests)} and ${formatNumber(
            EVENT_CONSTRAINTS.maxGuests
          )} guests.`}
        />
      </>
    );
  }

  if (step === 2) {
    return (
      <>
        <SelectField
          id="wizard-cuisine"
          label="Cuisine"
          value={values.cuisine}
          onChange={(value) => onChange('cuisine', value)}
          options={CUISINES}
          placeholder="Select cuisine"
          error={errors.cuisine}
          hint="The main cuisine you want served."
        />
        <SelectField
          id="wizard-meal-type"
          label="Meal preference"
          value={values.mealType}
          onChange={(value) => onChange('mealType', value)}
          options={MEAL_TYPES}
          placeholder="Select meal preference"
          error={errors.mealType}
          hint="Dietary or religious preference for the menu."
        />
      </>
    );
  }

  return (
    <>
      <TextField
        id="wizard-max-budget"
        label="Maximum budget"
        type="number"
        inputMode="numeric"
        value={values.maxBudget}
        onChange={(value) => onChange('maxBudget', value)}
        min={EVENT_CONSTRAINTS.minBudget}
        max={EVENT_CONSTRAINTS.maxBudget}
        error={errors.maxBudget}
        hint="Total budget for catering, in rupees. We check how well it fits each caterer's per-plate pricing."
      />
      <TextAreaField
        id="wizard-notes"
        label="Additional notes"
        optional
        value={values.additionalNotes}
        onChange={(value) => onChange('additionalNotes', value)}
        maxLength={EVENT_CONSTRAINTS.maxNotesLength}
        error={errors.additionalNotes}
        hint="Anything else caterers should know — venue, serving time, special requests."
        placeholder="e.g. Rooftop venue, dinner service from 7 pm, one live counter."
      />
    </>
  );
}

interface SummaryRow {
  label: string;
  value: string;
}

function SummaryGroup({
  title,
  step,
  rows,
  onEditStep,
}: {
  title: string;
  step: WizardStep;
  rows: SummaryRow[];
  onEditStep: (step: WizardStep) => void;
}) {
  return (
    <div className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface)] p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <button
          type="button"
          onClick={() => onEditStep(step)}
          aria-label={`Edit ${title}`}
          className={buttonClasses('ghost', 'sm')}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </button>
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              {row.label}
            </dt>
            <dd className="mt-0.5 text-sm text-ink">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function displayGuestCount(value: string): string {
  if (!value.trim()) return 'Not set';
  const parsed = parseWholeNumber(value);
  return `${parsed === null ? value : formatNumber(parsed)} guests`;
}

function displayBudget(value: string): string {
  if (!value.trim()) return 'Not set';
  const parsed = parseWholeNumber(value);
  return parsed === null ? `₹${value}` : formatRupees(parsed);
}

interface ReviewSummaryProps {
  values: WizardValues;
  onEditStep: (step: WizardStep) => void;
}

export function ReviewSummary({ values, onEditStep }: ReviewSummaryProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-muted">
        Check your requirements before submitting — caterers are matched on exactly these details.
      </p>
      <SummaryGroup
        title="Event details"
        step={0}
        onEditStep={onEditStep}
        rows={[
          { label: 'Event type', value: values.eventType || 'Not set' },
          {
            label: 'Event date',
            value: values.eventDate ? formatEventDate(values.eventDate) : 'Not set',
          },
        ]}
      />
      <SummaryGroup
        title="Location & guests"
        step={1}
        onEditStep={onEditStep}
        rows={[
          { label: 'City', value: values.city || 'Not set' },
          { label: 'Guests', value: displayGuestCount(values.guestCount) },
        ]}
      />
      <SummaryGroup
        title="Food preferences"
        step={2}
        onEditStep={onEditStep}
        rows={[
          { label: 'Cuisine', value: values.cuisine || 'Not set' },
          { label: 'Meal preference', value: values.mealType || 'Not set' },
        ]}
      />
      <SummaryGroup
        title="Budget & notes"
        step={3}
        onEditStep={onEditStep}
        rows={[
          { label: 'Maximum budget', value: displayBudget(values.maxBudget) },
          { label: 'Additional notes', value: values.additionalNotes.trim() || 'None' },
        ]}
      />
    </div>
  );
}
