export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white shadow-soft hover:bg-primary-hover active:bg-primary-hover disabled:bg-primary',
  secondary:
    'border border-line-strong bg-surface text-ink hover:border-primary hover:text-primary disabled:hover:border-line-strong disabled:hover:text-ink',
  ghost: 'text-primary hover:bg-primary-50 disabled:hover:bg-transparent',
  danger: 'bg-danger text-white hover:opacity-90',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-3.5 text-sm',
  md: 'h-11 gap-2 px-5',
  lg: 'h-13 gap-2 px-7 text-base',
};

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  return [
    'inline-flex items-center justify-center rounded-[var(--radius-sm)] font-semibold',
    'transition-colors duration-150 [transition-timing-function:var(--ease-brand)]',
    'disabled:cursor-not-allowed disabled:opacity-50',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
  ].join(' ');
}
