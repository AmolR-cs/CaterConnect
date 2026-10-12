import { Check } from 'lucide-react';

import { WIZARD_STEP_LABELS } from './wizardFields';
import type { WizardStep } from './wizardFields';

interface WizardProgressProps {
  step: WizardStep;
  onStepClick: (step: WizardStep) => void;
}

export function WizardProgress({ step, onStepClick }: WizardProgressProps) {
  return (
    <nav aria-label="Wizard progress">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
        {WIZARD_STEP_LABELS.map((label, index) => {
          const stepIndex = index as WizardStep;
          const isCurrent = stepIndex === step;
          const isDone = stepIndex < step;
          return (
            <li key={label} className="flex items-center gap-2">
              {index > 0 && (
                <span aria-hidden="true" className="hidden h-px w-5 bg-line sm:block" />
              )}
              <button
                type="button"
                onClick={isDone ? () => onStepClick(stepIndex) : undefined}
                disabled={!isDone}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                  isCurrent
                    ? 'border-primary bg-primary-50 font-semibold text-primary'
                    : isDone
                      ? 'border-line text-ink hover:border-line-strong'
                      : 'border-line text-ink-muted'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold ${
                    isCurrent
                      ? 'bg-primary text-white'
                      : isDone
                        ? 'bg-primary-50 text-primary'
                        : 'bg-canvas text-ink-muted'
                  }`}
                >
                  {isDone ? <Check className="h-3 w-3" /> : index + 1}
                </span>
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
