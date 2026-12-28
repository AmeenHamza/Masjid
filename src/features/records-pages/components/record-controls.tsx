import Link from 'next/link';
import type { RecordsPageKey } from '@/features/records-pages/filters';
import type { FilterField, RecordsPage } from '@/features/records-pages/types';

/** Works without JavaScript: choosing opens the same page with the choice in its address. */
export function FilterForm({ page, fields, view, submitLabel }: { page: RecordsPageKey; fields: FilterField[]; view?: string; submitLabel: string }) {
  return (
    <form action={`/${page}`} className="mb-6 grid gap-3 rounded-panel border border-line bg-surface p-4 950/70 sm:flex sm:flex-wrap sm:items-end">
      {view ? <input type="hidden" name="view" value={view} /> : null}
      {fields.map((field) => (
        <label key={field.name} className="min-w-0 flex-1 text-sm font-semibold">
          <span className="mb-2 block">{field.label}</span>
          <select name={field.name} defaultValue={field.value} className="h-12 w-full rounded-control border border-line-strong bg-surface px-3 900">
            {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      ))}
      <button type="submit" className="h-12 rounded-control bg-brand px-6 text-sm font-bold text-on-brand hover:bg-brand-deep">{submitLabel}</button>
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
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-control border border-line bg-surface px-4 text-center text-sm font-bold aria-[current=page]:border-brand aria-[current=page]:bg-brand aria-[current=page]:text-on-brand"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

type PageLink = { label: string; href: string };

export function PageLinks({ label, position, previous, next }: { label: string; position: string; previous?: PageLink; next?: PageLink }) {
  const link = (target?: PageLink) => (target ? <Link href={target.href} prefetch={false} className="inline-flex min-h-11 items-center rounded-control border border-line-strong px-5 font-bold">{target.label}</Link> : <span />);
  return (
    <nav aria-label={label} className="mt-4 flex items-center justify-between gap-3 text-sm">
      {link(previous)}
      <span>{position}</span>
      {link(next)}
    </nav>
  );
}
