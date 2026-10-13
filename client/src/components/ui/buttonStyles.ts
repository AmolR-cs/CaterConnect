export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Phase J — dark theme button variants.
 * Primary: champagne gold fill on dark surface.
 * Secondary: outlined gold border with transparent background.
 * Ghost: subtle text-only gold.
 * Danger: crimson fill.
 */
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-canvas font-semibold shadow-soft ' +
    'hover:bg-primary-hover active:scale-[0.98] ' +
    'disabled:bg-primary',
  secondary:
    'border border-primary/60 bg-transparent text-primary ' +
    'hover:bg-primary/10 hover:border-primary active:scale-[0.98] ' +
    'disabled:hover:border-primary/60 disabled:hover:bg-transparent',
  ghost:
    'text-primary hover:bg-primary/10 active:scale-[0.98] ' +
    'disabled:hover:bg-transparent',
  danger:
    'bg-danger text-white hover:opacity-90 active:scale-[0.98]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-3.5 text-sm',
  md: 'h-11 gap-2 px-5',
  lg: 'h-13 gap-2.5 px-7 text-base',
};

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  return [
    'inline-flex items-center justify-center rounded-[var(--radius-sm)] font-semibold',
    'transition-all duration-150 [transition-timing-function:var(--ease-brand)]',
    'disabled:cursor-not-allowed disabled:opacity-50',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
  ].join(' ');
}
