import Link from 'next/link';
import type { RecordsPageKey } from '@/features/records-pages/filters';
import type { FilterField, RecordsPage } from '@/features/records-pages/types';

/** Works without JavaScript: choosing opens the same page with the choice in its address. */
export function FilterForm({ page, fields, view, submitLabel }: { page: RecordsPageKey; fields: FilterField[]; view?: string; submitLabel: string }) {
  return (
    <form action={`/${page}`} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-950/70 sm:flex sm:flex-wrap sm:items-end">
      {view ? <input type="hidden" name="view" value={view} /> : null}
      {fields.map((field) => (
        <label key={field.name} className="min-w-0 flex-1 text-sm font-semibold">
          <span className="mb-2 block">{field.label}</span>
          <select name={field.name} defaultValue={field.value} className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-white/15 dark:bg-slate-900">
            {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      ))}
      <button type="submit" className="h-12 rounded-xl bg-emerald-700 px-6 text-sm font-bold text-white hover:bg-emerald-800">{submitLabel}</button>
    </form>
  );
}

export function Tabs({ tabs, label }: { tabs: NonNullable<RecordsPage['tabs']>; label: string }) {
  return (
    <nav aria-label={label} className="mb-6 flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.isActive ? 'page' : undefined}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-center text-sm font-bold aria-[current=page]:border-emerald-700 aria-[current=page]:bg-emerald-700 aria-[current=page]:text-white dark:border-white/10 dark:bg-white/5"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

type PageLink = { label: string; href: string };

export function PageLinks({ label, position, previous, next }: { label: string; position: string; previous?: PageLink; next?: PageLink }) {
  const link = (target?: PageLink) => (target ? <Link href={target.href} prefetch={false} className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-5 font-bold dark:border-white/15">{target.label}</Link> : <span />);
  return (
    <nav aria-label={label} className="mt-4 flex items-center justify-between gap-3 text-sm">
      {link(previous)}
      <span>{position}</span>
      {link(next)}
    </nav>
  );
}
