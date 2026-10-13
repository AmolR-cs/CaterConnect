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
                <span
                  aria-hidden="true"
                  className="hidden h-px w-5 sm:block"
                  style={{ backgroundColor: isDone ? 'var(--color-primary)' : 'var(--color-line)' }}
                />
              )}
              <button
                type="button"
                onClick={isDone ? () => onStepClick(stepIndex) : undefined}
                disabled={!isDone}
                aria-current={isCurrent ? 'step' : undefined}
                className="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-all"
                style={
                  isCurrent
                    ? {
                        border: '1px solid var(--color-primary)',
                        backgroundColor: 'rgba(214,173,101,0.12)',
                        color: 'var(--color-primary)',
                        fontWeight: 600,
                      }
                    : isDone
                      ? {
                          border: '1px solid var(--color-line-strong)',
                          color: 'var(--color-ink)',
                          cursor: 'pointer',
                        }
                      : {
                          border: '1px solid var(--color-line)',
                          color: 'var(--color-ink-faint)',
                          cursor: 'default',
                        }
                }
              >
                <span
                  aria-hidden="true"
                  className="flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold"
                  style={
                    isCurrent
                      ? {
                          backgroundColor: 'var(--color-primary)',
                          color: 'var(--color-canvas)',
                        }
                      : isDone
                        ? {
                            backgroundColor: 'rgba(214,173,101,0.15)',
                            color: 'var(--color-primary)',
                          }
                        : {
                            backgroundColor: 'var(--color-surface-hover)',
                            color: 'var(--color-ink-muted)',
                          }
                  }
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
