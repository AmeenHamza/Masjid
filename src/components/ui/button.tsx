import type { ButtonHTMLAttributes } from 'react';
import { buttonStyle, type ButtonSize, type ButtonVariant } from '@/components/ui/button-style';
import { Spinner } from '@/components/ui/feedback';
import { cn } from '@/lib/utils';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; /** Shows that something is happening, and stops a second press. */ busy?: boolean };

export function Button({ className, variant, size, busy = false, disabled, type = 'button', children, ...props }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={cn(buttonStyle(variant, size), className)} {...props}>
      {busy ? <Spinner /> : null}
      {children}
    </button>
  );
}
