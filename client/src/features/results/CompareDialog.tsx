import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

import type { RecommendationItem } from '../../lib/events';
import { CompareStacked, CompareTable } from './CompareCells';
import { buildCompareRows } from './compareRows';

const FOCUSABLE =
  'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface CompareDialogProps {
  items: RecommendationItem[];
  /** Whole days until the event, so lead time can be stated against a real date. */
  daysUntilEvent: number | null;
  onClose: () => void;
}

export function CompareDialog({ items, daysUntilEvent, onClose }: CompareDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const rows = buildCompareRows(items, daysUntilEvent);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden onClick={onClose} />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-heading"
        className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[var(--radius-lg)] bg-[var(--color-surface-raised)] border border-[var(--color-line)] shadow-pop sm:max-w-5xl sm:rounded-[var(--radius-lg)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow">Side by side</p>
            <h2 id="compare-heading" className="heading-display mt-1 text-xl sm:text-2xl">
              Comparing {items.length} caterer{items.length === 1 ? '' : 's'}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-muted">
              Everything here comes from the caterers' own listings and your match results. Match
              scores express relevance — not a guarantee of quality or availability.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-line text-ink-muted transition-colors duration-150 [transition-timing-function:var(--ease-brand)] hover:border-primary hover:text-primary"
          >
            <X size={20} strokeWidth={1.75} aria-hidden />
          </button>
        </header>

        <div className="overflow-y-auto px-5 py-5 sm:px-6">
          <CompareTable rows={rows} items={items} />
          <CompareStacked rows={rows} items={items} />
        </div>
      </div>
    </div>
  );
}
