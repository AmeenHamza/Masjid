import Link from 'next/link';
import { buttonStyle } from '@/components/ui/button-style';
import type { RecordsPageKey } from '@/features/records-pages/filters';
import type { FilterField, RecordsPage } from '@/features/records-pages/types';

/** Works without JavaScript: choosing opens the same page with the choice in its address. */
export function FilterForm({ page, fields, view, submitLabel }: { page: RecordsPageKey; fields: FilterField[]; view?: string; submitLabel: string }) {
  return (
    <form action={`/${page}`} className="mb-10 grid grid-cols-2 items-end gap-3 max-sm:[&>button]:col-span-2 sm:flex sm:flex-wrap sm:items-end">
      {view ? <input type="hidden" name="view" value={view} /> : null}
      {fields.map((field) => (
        <label key={field.name} className="min-w-0 flex-1 text-sm">
          <span className="mb-1.5 block font-medium">{field.label}</span>
          <select name={field.name} defaultValue={field.value} className="h-12 w-full rounded-control border border-line-strong bg-surface px-3 text-base text-ink">
            {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      ))}
      <button type="submit" className={buttonStyle('primary', 'lg')}>{submitLabel}</button>
    </form>
  );
}

export function Tabs({ tabs, label }: { tabs: NonNullable<RecordsPage['tabs']>; label: string }) {
  return (
    <nav aria-label={label} className="slabs mb-8 [--slab:10rem]">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.isActive ? 'page' : undefined}
          className="flex min-h-12 items-center justify-center px-4 text-center font-medium hover:bg-page aria-[current=page]:!bg-brand aria-[current=page]:text-on-brand"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

type PageLink = { label: string; href: string };

export function PageLinks({ label, position, previous, next }: { label: string; position: string; previous?: PageLink; next?: PageLink }) {
  const link = (target?: PageLink) => (target ? <Link href={target.href} prefetch={false} className={buttonStyle('outline')}>{target.label}</Link> : <span />);
  return (
    <nav aria-label={label} className="mt-4 flex items-center justify-between gap-3 text-sm">
      {link(previous)}
      <span>{position}</span>
      {link(next)}
    </nav>
  );
}
