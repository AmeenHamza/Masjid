import type { HTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const TONES = {
  neutral: 'border-line bg-sunken text-ink',
  good: 'border-brand/30 bg-brand-tint text-brand-deep',
  info: 'border-info/30 bg-info-tint text-info',
  warn: 'border-warn/30 bg-warn-tint text-warn',
  danger: 'border-danger/30 bg-danger-tint text-danger'
};

export type Tone = keyof typeof TONES;

export function Spinner() {
  return <Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin" />;
}

export function Loading({ children }: { children: ReactNode }) {
  return <p role="status" className="flex items-center gap-2 py-8 text-sm text-soft"><Spinner />{children}</p>;
}

/** A message that stays on the page. Problems are read out at once. */
export function Notice({ tone = 'neutral', className, ...props }: HTMLAttributes<HTMLDivElement> & { tone?: Tone }) {
  return <div role={tone === 'danger' ? 'alert' : undefined} className={cn('rounded-control border px-4 py-3 text-sm', TONES[tone], className)} {...props} />;
}

export function Badge({ tone = 'neutral', className, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={cn('inline-flex items-center rounded-control border px-2 py-0.5 text-sm font-medium', TONES[tone], className)} {...props} />;
}

/** Nothing to show yet: a piece of the masjid wall instead of an empty space. */
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="text-sunken">
      <div aria-hidden="true" className="carved-edge" />
      <p className="bg-sunken px-4 pb-12 pt-9 text-center text-ink">{children}</p>
    </div>
  );
}
