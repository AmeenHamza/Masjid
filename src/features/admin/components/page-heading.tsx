import type { ReactNode } from 'react';

/** The title of an admin page, with its main button beside it. */
export function PageHeading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line-strong pb-4">
      <div className="min-w-0">
        <h1 className="text-heading">{title}</h1>
        {description ? <p className="mt-1 max-w-prose text-sm leading-6 text-soft">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}
