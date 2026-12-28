import type { ReactNode } from 'react';

export function PageHeading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-emerald-900/10 bg-white/80 p-4 shadow-sm sm:p-6">
      <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
      {description ? <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">{description}</p> : null}
      {children}
    </div>
  );
}
