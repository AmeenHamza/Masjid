import { ARCH, PalmShape } from '@/features/courtyard/components/courtyard-picture';

const DOORS = Array.from({ length: 16 }, (_, index) => 15 + index * 80);

/**
 * Drawn apart from the wall, whose picture is cut to the width of the screen.
 * The wall ends at 192 of its 250 parts, and the trunk goes down behind it.
 */
const Palm = ({ className }: { className: string }) => (
  <svg viewBox="-108 -294 216 294" className={`absolute bottom-[calc(max(15vw,76.8%)-2.5rem)] opacity-90 ${className}`}><PalmShape /></svg>
);

/** The courtyard of the hero after Isha, seen from further away: the page ends where it began. */
export function NightCourtyard() {
  return (
    <div aria-hidden="true" className="relative">
      <Palm className="end-[34%] h-28 md:end-[24%] md:h-40" />
      <Palm className="end-[5%] h-32 md:h-52" />
      <svg viewBox="0 0 1280 250" preserveAspectRatio="xMidYMax slice" className="relative block h-44 w-full md:h-[max(16rem,19.6vw)]">
        <defs>
          <pattern id="night-merlon" width="26" height="26" patternUnits="userSpaceOnUse" y="58"><path d="M2 26V14C2 8 10 9 13 0C16 9 24 8 24 14V26Z" fill="#2F4A4C" /></pattern>
          <path id="night-door" d={ARCH} transform="scale(.74)" />
        </defs>
        <rect y="58" width="1280" height="26" fill="url(#night-merlon)" />
        <rect y="83" width="1280" height="123" fill="#2F4A4C" />
        <rect y="92" width="1280" height="3" fill="#06151B" opacity="0.4" />
        <g fill="#0B2A2C">{DOORS.map((x) => <use key={x} href="#night-door" x={x} y="110" />)}</g>
        <g fill="#F2C879">{DOORS.filter((_, index) => index % 5 === 2).map((x) => <use key={x} href="#night-door" x={x} y="110" />)}</g>
        <rect y="206" width="1280" height="44" fill="#16343A" />
        <path d="M640 206V250M560 206L470 250M480 206L300 250M400 206L130 250M320 206L-40 250M720 206L810 250M800 206L980 250M880 206L1150 250M960 206L1320 250" stroke="#2F4A4C" strokeWidth="2" />
      </svg>
    </div>
  );
}
