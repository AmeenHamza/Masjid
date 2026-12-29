import { ARCH, PalmShape } from '@/features/courtyard/components/courtyard-picture';

const DOORS = Array.from({ length: 16 }, (_, index) => 15 + index * 80);

/** The courtyard of the hero after Isha, seen from further away: the page ends where it began. */
export function NightCourtyard() {
  return (
    <svg aria-hidden="true" viewBox="0 0 1280 250" preserveAspectRatio="xMidYMax slice" className="relative block h-44 w-full md:h-64">
      <defs>
        <pattern id="night-merlon" width="26" height="26" patternUnits="userSpaceOnUse" y="58"><path d="M2 26V14C2 8 10 9 13 0C16 9 24 8 24 14V26Z" fill="#2F4A4C" /></pattern>
        <path id="night-door" d={ARCH} transform="scale(.74)" />
      </defs>
      <g transform="translate(1108 206) scale(.8)" opacity="0.9"><PalmShape /></g>
      <g transform="translate(150 206) scale(.68)" opacity="0.9"><PalmShape /></g>
      <rect y="58" width="1280" height="26" fill="url(#night-merlon)" />
      <rect y="83" width="1280" height="123" fill="#2F4A4C" />
      <rect y="92" width="1280" height="3" fill="#06151B" opacity="0.4" />
      <g fill="#0B2A2C">{DOORS.map((x) => <use key={x} href="#night-door" x={x} y="110" />)}</g>
      <g fill="#F2C879">{DOORS.filter((_, index) => index % 5 === 2).map((x) => <use key={x} href="#night-door" x={x} y="110" />)}</g>
      <rect y="206" width="1280" height="44" fill="#16343A" />
      <path d="M640 206V250M560 206L470 250M480 206L300 250M400 206L130 250M320 206L-40 250M720 206L810 250M800 206L980 250M880 206L1150 250M960 206L1320 250" stroke="#2F4A4C" strokeWidth="2" />
    </svg>
  );
}
