export const ARCH = 'M0 130V52C0 44 7 42 8 35C9 26 18 25 21 18C24 10 31 8 35 0C39 8 46 10 49 18C52 25 61 26 62 35C63 42 70 44 70 52V130Z';
const ARCHES = Array.from({ length: 12 }, (_, index) => 60 + index * 100);
/** Doorways; the other arches have a lattice screen. */
const DOORS = [360, 660, 960];
const FLOOR_LINES = 'M640 608V760M520 608L400 760M400 608L160 760M280 608L-80 760M160 608L-320 760M760 608L880 760M880 608L1120 760M1000 608L1360 760M1120 608L1600 760';

export function PalmShape() {
  return (
    <>
      <path d="M-6 0C-4 -70 -7 -130 2 -190L10 -190C6 -130 9 -70 10 0Z" fill="#6B5644" />
      <g fill="#24513F">
        <path d="M6 -192C-30 -236 -78 -226 -104 -186C-70 -208 -32 -206 6 -186Z" />
        <path d="M6 -192C-20 -250 -58 -268 -92 -258C-54 -246 -22 -222 4 -186Z" />
        <path d="M6 -192C4 -252 24 -282 56 -290C34 -262 22 -228 12 -186Z" />
        <path d="M6 -192C40 -246 82 -246 112 -220C76 -222 40 -210 10 -184Z" />
        <path d="M6 -192C46 -216 88 -196 100 -154C74 -182 42 -192 8 -182Z" />
        <path d="M6 -192C-34 -204 -72 -178 -78 -140C-56 -168 -26 -184 6 -182Z" />
      </g>
    </>
  );
}

/** The sky alone, for the Urdu page, where the wall is made of the prayer times themselves. */
export function SkyPicture() {
  return (
    <div aria-hidden="true" className="absolute inset-0">
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><SkyGradient end={1.8} /><rect width="1" height="1" fill="url(#sky)" /></svg>
      <div className="sky-orb-disc" />
      <svg viewBox="-110 -295 230 230" className="absolute bottom-0 start-[4%] h-56 max-md:hidden"><g className="sky-palm"><PalmShape /></g></svg>
    </div>
  );
}

/** The marble in front of the Urdu wall. */
export function FloorPicture() {
  return (
    <div aria-hidden="true" className="sky-floor h-14 border-t-[3px] border-line-strong md:h-24">
      <svg viewBox="0 608 1280 152" preserveAspectRatio="none" className="h-full w-full"><path d={FLOOR_LINES} stroke="#4D6067" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg>
    </div>
  );
}

/** On the low Urdu sky the bright colour ends below the picture, so white letters stay easy to read. */
const SkyGradient = ({ end = 1 }: { end?: number }) => (
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2={end}>
      <stop className="sky-top" offset="0" />
      <stop className="sky-low" offset="0.72" />
    </linearGradient>
  </defs>
);

/** The masjid's courtyard, drawn small enough to be part of the page. */
export function CourtyardPicture() {
  return (
    <svg aria-hidden="true" viewBox="0 0 1280 760" preserveAspectRatio="xMaxYMax slice" className="absolute inset-x-0 bottom-32 top-0 h-[calc(100%-8rem)] w-full md:bottom-0 md:h-full">
      <defs>
        <pattern id="merlon" width="32" height="34" patternUnits="userSpaceOnUse" y="406">
          <path className="sky-wall" d="M3 34V18C3 11 13 12 16 1C19 12 29 11 29 18V34Z" />
        </pattern>
        <pattern id="jali" width="14" height="14" patternUnits="userSpaceOnUse">
          <path className="sky-jali" d="M7 0L14 7L7 14L0 7Z" fill="none" strokeWidth="2" />
        </pattern>
        <path id="arch" d={ARCH} />
        <g id="palm"><PalmShape /></g>
      </defs>
      <SkyGradient />
      <rect width="1280" height="760" fill="url(#sky)" />
      <circle className="sky-orb" r="38" />
      <rect y="406" width="1280" height="34" fill="url(#merlon)" />
      <rect className="sky-wall" y="438" width="1280" height="180" />
      <rect y="446" width="1280" height="4" fill="#4D6067" opacity="0.25" />
      <g className="sky-lit">{ARCHES.map((x) => <use key={x} href="#arch" x={x} y="478" />)}</g>
      <g fill="url(#jali)" opacity="0.75">{ARCHES.filter((x) => !DOORS.includes(x)).map((x) => <rect key={x} x={x} y="530" width="70" height="78" />)}</g>
      <rect y="608" width="1280" height="152" fill="#B9C6CB" />
      <path d={FLOOR_LINES} stroke="#4D6067" strokeWidth="3" />
      <rect className="sky-shade" y="608" width="1280" height="152" />
      <g className="sky-palm"><use href="#palm" x="1010" y="640" /></g>
      <g className="sky-palm"><use href="#palm" x="1190" y="668" /></g>
    </svg>
  );
}
