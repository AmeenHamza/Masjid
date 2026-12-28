import { Link } from '@/navigation';
import { Card } from '@/components/ui/card';

const cards = [
  { key: 'income', color: 'bg-emerald-700', href: '/income' },
  { key: 'expense', color: 'bg-emerald-700', href: '/expense' },
  { key: 'shop', color: 'bg-emerald-700', href: '/shop' },
  { key: 'shopBalance', color: 'bg-amber-700', href: '/shop' },
  { key: 'donation', color: 'bg-emerald-700', href: '/donations' },
  { key: 'fitrah', color: 'bg-emerald-700', href: '/fitrah' },
  { key: 'project', color: 'bg-emerald-700', href: '/projects' },
  { key: 'gallery', color: 'bg-emerald-700', href: '/gallery' }
];

// Optional per-card href overrides, e.g. to deep-link into the same
// month/year period the dashboard is currently showing for that field
// (income/expense/donation/shop all keep their own Month + "All Months"
// filter on the destination page, so clicking through and then switching to
// "All" is always one click away).
type Props = {
  labels: Record<string, string>;
  counts: Record<string, string>;
  showMoreLabel: string;
  hrefs?: Record<string, string>;
  /** Lines under a figure that say what it counts. */
  notes?: Record<string, string[]>;
  /** Pages that visitors cannot open. */
  hidden: readonly string[];
};

export function NavGrid({ labels, counts, showMoreLabel, hrefs, notes, hidden }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.filter((card) => !hidden.includes(card.href.slice(1))).map((card) => (
        <Link key={card.key} href={hrefs?.[card.key] ?? card.href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-3xl">
          <Card className={`group relative overflow-hidden border-0 p-0 text-white shadow-lg transition hover:shadow-xl hover:brightness-105 ${card.color}`}>
            <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),transparent_42%)] opacity-80 transition duration-300 group-hover:opacity-100" />
            <div className="relative flex h-full flex-col justify-between p-5">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-white/70">{labels[card.key]}</p>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <div className="text-3xl font-black tabular-nums">{counts[card.key]}</div>
                </div>
                {notes?.[card.key]?.map((note) => <p key={note} className="mt-2 text-sm leading-6 text-white">{note}</p>)}
              </div>
              <span className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-white/95 px-5 text-sm font-bold text-slate-950 transition group-hover:bg-white">
                {showMoreLabel}
              </span>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  );
}
