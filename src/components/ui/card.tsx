import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('rounded-panel border border-line bg-surface p-4 shadow-raised sm:p-6', className)} {...props} />;
}

export function CardTitle({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="mb-4">
      <h2 className="text-subheading">{children}</h2>
      {note ? <p className="mt-1 max-w-prose text-sm leading-6 text-soft">{note}</p> : null}
    </div>
  );
}

/** Names with their values, as in a record or a summary. */
export function Facts({ items, className }: { items: Array<{ name?: string; label: string; value: ReactNode }>; className?: string }) {
  return (
    <dl className={cn('grid gap-x-6 sm:grid-cols-2', className)}>
      {items.map((item) => (
        <div key={item.name ?? item.label} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 border-b border-line py-2 text-sm">
          <dt className="text-soft">{item.label}</dt>
          <dd className="min-w-0 whitespace-pre-line break-words font-medium">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
