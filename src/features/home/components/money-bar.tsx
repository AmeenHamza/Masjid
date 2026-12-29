export type MoneyPart = { label: string; amount: number; tone: 'rent' | 'donations' | 'other' | 'spent' };

const TONES = { rent: 'bg-brand', donations: 'bg-info', other: 'bg-warn', spent: 'bg-spent' };
/** A narrower part has no room for its words on a phone; they then stand below the bar only. */
const ROOM_FOR_WORDS = 0.42;

type Props = { label: string; total: string; parts: MoneyPart[]; /** The amount that fills the whole width, the same for bars that are compared. */ scale: number; money: (amount: number) => string };

export function MoneyBar({ label, total, parts, scale, money }: Props) {
  const share = (amount: number) => (scale > 0 ? amount / scale : 0);
  const rest = 1 - parts.reduce((sum, part) => sum + share(part.amount), 0);
  const isRoomy = parts.every((part) => share(part.amount) >= ROOM_FOR_WORDS);

  return (
    <div>
      <p className="mb-2.5 flex flex-wrap justify-between gap-x-6 text-lg"><span>{label}</span><strong className="font-semibold tabular-nums">{total}</strong></p>
      <div aria-hidden={isRoomy ? undefined : true} className={`flex gap-[3px] ${isRoomy ? 'min-h-[4.25rem]' : 'h-[4.25rem]'}`}>
        {parts.filter((part) => part.amount > 0).map((part) => (
          <div key={part.label} style={{ flex: `${share(part.amount)} 1 0` }} className={`min-w-1 px-3.5 py-2 text-sm text-on-brand ${TONES[part.tone]}`}>
            {isRoomy ? <PartWords part={part} money={money} /> : null}
          </div>
        ))}
        {rest > 0.001 ? <div aria-hidden="true" style={{ flex: `${rest} 1 0` }} className="bg-sunken" /> : null}
      </div>
      {isRoomy ? null : (
        <ul className="mt-2 flex flex-wrap gap-x-8 gap-y-1 text-sm">
          {parts.map((part) => (
            <li key={part.label} className="flex items-start gap-2.5"><span aria-hidden="true" className={`mt-1 h-4 w-4 shrink-0 rtl:mt-2 ${TONES[part.tone]}`} /><span><PartWords part={part} money={money} /></span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

const PartWords = ({ part, money }: { part: MoneyPart; money: Props['money'] }) => <>{part.label} <strong className="block font-semibold tabular-nums">{money(part.amount)}</strong></>;
