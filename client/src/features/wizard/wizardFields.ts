import {
  CITIES,
  CUISINES,
  EVENT_CONSTRAINTS,
  EVENT_TYPES,
  MEAL_TYPES,
  eventDateWindowError,
} from '@caterconnect/shared';
import type { EventPayload } from '@caterconnect/shared';

import { formatNumber } from '../../lib/events';
import type { EventDto } from '../../lib/events';

/** Raw wizard state — every control edits strings; parsing happens on validate/save. */
export interface WizardValues {
  eventType: string;
  eventDate: string;
  city: string;
  guestCount: string;
  cuisine: string;
  mealType: string;
  maxBudget: string;
  additionalNotes: string;
}

export const EMPTY_WIZARD_VALUES: WizardValues = {
  eventType: '',
  eventDate: '',
  city: '',
  guestCount: '',
  cuisine: '',
  mealType: '',
  maxBudget: '',
  additionalNotes: '',
};

export const WIZARD_STEP_LABELS = [
  'Event details',
  'Location & guests',
  'Food preferences',
  'Budget & review',
] as const;

export type WizardStep = 0 | 1 | 2 | 3;

export const LAST_WIZARD_STEP: WizardStep = 3;

export type WizardErrors = Partial<Record<keyof WizardValues, string>>;

export const WIZARD_FIELD_ORDER: (keyof WizardValues)[] = [
  'eventType',
  'eventDate',
  'city',
  'guestCount',
  'cuisine',
  'mealType',
  'maxBudget',
  'additionalNotes',
];

const FIELD_STEP: Record<keyof WizardValues, WizardStep> = {
  eventType: 0,
  eventDate: 0,
  city: 1,
  guestCount: 1,
  cuisine: 2,
  mealType: 2,
  maxBudget: 3,
  additionalNotes: 3,
};

export function isWizardField(key: string): key is keyof WizardValues {
  return key in FIELD_STEP;
}

export function stepForField(key: keyof WizardValues): WizardStep {
  return FIELD_STEP[key];
}

export function stepFields(step: WizardStep): (keyof WizardValues)[] {
  return WIZARD_FIELD_ORDER.filter((field) => FIELD_STEP[field] === step);
}

export function parseWholeNumber(value: string): number | null {
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
}

function isOption(options: readonly string[], value: string): boolean {
  return options.includes(value);
}

const GUEST_RANGE_MESSAGE = `Enter a whole number between ${formatNumber(
  EVENT_CONSTRAINTS.minGuests
)} and ${formatNumber(EVENT_CONSTRAINTS.maxGuests)} guests.`;

const BUDGET_RANGE_MESSAGE = `Enter a whole number between ₹${formatNumber(
  EVENT_CONSTRAINTS.minBudget
)} and ₹${formatNumber(EVENT_CONSTRAINTS.maxBudget)}.`;

const NOTES_LENGTH_MESSAGE = `Keep additional notes within ${formatNumber(
  EVENT_CONSTRAINTS.maxNotesLength
)} characters.`;

function validateField(
  field: keyof WizardValues,
  values: WizardValues,
  now: Date
): string | undefined {
  const value = values[field].trim();
  switch (field) {
    case 'eventType':
      return value && isOption(EVENT_TYPES, value) ? undefined : 'Choose an event type.';
    case 'eventDate':
      if (!value) return 'Choose your event date.';
      return eventDateWindowError(value, now) ?? undefined;
    case 'city':
      return value && isOption(CITIES, value) ? undefined : 'Choose your event city.';
    case 'guestCount': {
      if (!value) return 'Enter the number of guests.';
      const parsed = parseWholeNumber(value);
      if (
        parsed === null ||
        parsed < EVENT_CONSTRAINTS.minGuests ||
        parsed > EVENT_CONSTRAINTS.maxGuests
      ) {
        return GUEST_RANGE_MESSAGE;
      }
      return undefined;
    }
    case 'cuisine':
      return value && isOption(CUISINES, value) ? undefined : 'Choose a cuisine.';
    case 'mealType':
      return value && isOption(MEAL_TYPES, value) ? undefined : 'Choose a meal preference.';
    case 'maxBudget': {
      if (!value) return 'Enter your maximum budget in rupees.';
      const parsed = parseWholeNumber(value);
      if (
        parsed === null ||
        parsed < EVENT_CONSTRAINTS.minBudget ||
        parsed > EVENT_CONSTRAINTS.maxBudget
      ) {
        return BUDGET_RANGE_MESSAGE;
      }
      return undefined;
    }
    case 'additionalNotes':
      return value.length > EVENT_CONSTRAINTS.maxNotesLength ? NOTES_LENGTH_MESSAGE : undefined;
  }
}

export function validateStep(step: WizardStep, values: WizardValues, now: Date): WizardErrors {
  const errors: WizardErrors = {};
  for (const field of stepFields(step)) {
    const error = validateField(field, values, now);
    if (error) errors[field] = error;
  }
  return errors;
}

export function validateAll(values: WizardValues, now: Date): WizardErrors {
  const errors: WizardErrors = {};
  for (const field of WIZARD_FIELD_ORDER) {
    const error = validateField(field, values, now);
    if (error) errors[field] = error;
  }
  return errors;
}

export function hasErrors(errors: WizardErrors): boolean {
  return WIZARD_FIELD_ORDER.some((field) => errors[field] !== undefined);
}

export function firstErrorField(errors: WizardErrors): keyof WizardValues | null {
  return WIZARD_FIELD_ORDER.find((field) => errors[field] !== undefined) ?? null;
}

/**
 * Converts form state to an API payload: empty string clears the field (`null`),
 * a valid value is sent, and anything invalid is omitted so a draft save can
 * never persist garbage or overwrite a stored value with `null`.
 */
export function toEventPayload(values: WizardValues, now: Date): EventPayload {
  return {
    eventType: optionValueOrNull(EVENT_TYPES, values.eventType),
    eventDate: dateValueOrNull(values.eventDate, now),
    city: optionValueOrNull(CITIES, values.city),
    guestCount: boundedNumberOrNull(
      values.guestCount,
      EVENT_CONSTRAINTS.minGuests,
      EVENT_CONSTRAINTS.maxGuests
    ),
    cuisine: optionValueOrNull(CUISINES, values.cuisine),
    mealType: optionValueOrNull(MEAL_TYPES, values.mealType),
    maxBudget: boundedNumberOrNull(
      values.maxBudget,
      EVENT_CONSTRAINTS.minBudget,
      EVENT_CONSTRAINTS.maxBudget
    ),
    additionalNotes: notesOrNull(values.additionalNotes),
  };
}

function optionValueOrNull<T extends readonly string[]>(
  options: T,
  value: string
): T[number] | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return isOption(options, trimmed) ? (trimmed as T[number]) : undefined;
}

function dateValueOrNull(value: string, now: Date): string | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return eventDateWindowError(trimmed, now) === null ? trimmed : undefined;
}

function boundedNumberOrNull(value: string, min: number, max: number): number | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = parseWholeNumber(trimmed);
  if (parsed === null || parsed < min || parsed > max) return undefined;
  return parsed;
}

function notesOrNull(value: string): string | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > EVENT_CONSTRAINTS.maxNotesLength) return undefined;
  return trimmed;
}

export function fromEvent(event: EventDto): WizardValues {
  return {
    eventType: event.eventType ?? '',
    eventDate: event.eventDate ?? '',
    city: event.city ?? '',
    guestCount: event.guestCount !== null ? String(event.guestCount) : '',
    cuisine: event.cuisine ?? '',
    mealType: event.mealType ?? '',
    maxBudget: event.maxBudget !== null ? String(event.maxBudget) : '',
    additionalNotes: event.additionalNotes ?? '',
  };
}

function toDateInputValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** min/max attributes for the date picker — today through today + maxDaysAhead. */
export function dateInputBounds(now: Date): { min: string; max: string } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start.getTime() + EVENT_CONSTRAINTS.maxDaysAhead * 86_400_000);
  return { min: toDateInputValue(start), max: toDateInputValue(end) };
}
