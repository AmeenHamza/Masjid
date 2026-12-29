import Link from 'next/link';

/** The name of a section with the way to its own page. */
export function HomeHeading({ title, href, more }: { title: string; href: string; more: string }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 md:mb-10">
      <h2 className="text-heading">{title}</h2>
      <Link href={href} className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4">{more}</Link>
    </div>
  );
}
