import { cn } from '@/lib/utils';

const VARIANTS = {
  primary: 'bg-brand text-on-brand hover:bg-brand-deep',
  outline: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  danger: 'bg-danger text-on-brand hover:bg-danger-deep'
};

const SIZES = { sm: 'min-h-11 px-3 text-sm', md: 'min-h-11 px-5 text-sm', lg: 'min-h-12 px-6 text-base' };

export type ButtonVariant = keyof typeof VARIANTS;
export type ButtonSize = keyof typeof SIZES;

/** For a link that has to look like a button. */
export const buttonStyle = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md') =>
  cn('inline-flex items-center justify-center gap-2 rounded-control py-1.5 text-center font-medium transition-[background-color,transform] duration-quick active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60', VARIANTS[variant], SIZES[size]);
