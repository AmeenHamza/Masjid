import type { ReactNode } from 'react';
import type { Service } from '@/features/home-content/parts';

const HEAD = 'C0 44 7 42 8 35C9 26 18 25 21 18C24 10 31 8 35 0C39 8 46 10 49 18C52 25 61 26 62 35C63 42 70 44 70 52';

/** The outline of an arch in one line, stretched to the size of its box. Closed, it stands on a floor. */
export function ArchLine({ className = '', isClosed = false }: { className?: string; isClosed?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="-1 -1 72 102" preserveAspectRatio="none" className={className} fill="none" stroke="currentColor" strokeWidth="2">
      <path vectorEffect="non-scaling-stroke" d={`M0 ${isClosed ? 100 : 101}V52${HEAD}V${isClosed ? '100Z' : '101'}`} />
    </svg>
  );
}

/** The line of a doorway of any length: its top keeps this height, so the words inside never meet the line. */
const TOP_HEIGHT = 320;

export function DoorwayLine({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={`overflow-visible ${className}`} fill="none" stroke="currentColor" strokeWidth="2">
      <svg width="100%" height={TOP_HEIGHT} viewBox="0 0 70 52" preserveAspectRatio="none" overflow="visible">
        <path vectorEffect="non-scaling-stroke" d={`M0 52${HEAD}`} />
      </svg>
      <line x1="0" x2="0" y1={TOP_HEIGHT - 1} y2="100%" />
      <line x1="100%" x2="100%" y1={TOP_HEIGHT - 1} y2="100%" />
      <line x1="0" x2="100%" y1="100%" y2="100%" strokeLinecap="square" />
    </svg>
  );
}

/** A closed doorway with a lattice, where a picture is still missing. */
export function LatticeArch({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 70 88" className={className}>
      <defs>
        <pattern id="home-lattice" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M3.5 0L7 3.5L3.5 7L0 3.5Z" fill="none" stroke="currentColor" strokeWidth="0.7" /></pattern>
      </defs>
      <path d={`M0 88V52${HEAD}V88Z`} fill="url(#home-lattice)" />
    </svg>
  );
}

/** One doorway of the attendance board. */
export function SmallArch({ isFilled, isFaint = false }: { isFilled: boolean; isFaint?: boolean }) {
  return <path d={`M1 78V52${HEAD}V78Z`} transform="translate(1 1) scale(.97)" fill={isFilled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={isFaint ? 1.5 : 3} />;
}

/** A lamp hanging from the top of an arch. */
export function Lantern({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 120" className={className} fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M20 0V52M12 62L20 52L28 62M9 62H31M11 62L7 78L13 98H27L33 78L29 62M7 78H33M16 98L20 108L24 98M20 108V116" />
      <path d="M20 72C25 79 25 87 20 90C15 87 15 79 20 72Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

const Drawing = ({ children, className = 'h-16 w-16' }: { children: ReactNode; className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 64 64" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">{children}</svg>
);

export const SunriseDrawing = () => <Drawing className="h-12 w-12"><path d="M6 46H58M14 54H50M18 46A14 14 0 0 1 46 46M32 24V14M14 32L8 26M50 32L56 26M22 25L18 17M42 25L46 17" /></Drawing>;
export const JumaDrawing = () => <Drawing className="h-12 w-12"><path d="M8 56V34C8 24 24 22 32 8C40 22 56 24 56 34V56M4 56H60M22 56V44C22 38 29 37 32 30C35 37 42 38 42 44V56" /></Drawing>;

/** Each service as a line drawing. */
const SERVICE_DRAWINGS: Record<Service, string> = {
  // A prayer niche with its lamp and a mat in front.
  prayers: 'M12 44V28C12 18 26 16 32 4C38 16 52 18 52 28V44M6 44H58M20 44V31C20 25 29 23 32 16C35 23 44 25 44 31V44M18 50H46L52 60H12ZM32 16V24M32 24L29 30H35Z',
  // An open book on its stand.
  madrasa: 'M32 18C26 12 16 11 6 13V38C16 36 26 37 32 43C38 37 48 36 58 38V13C48 11 38 12 32 18ZM32 18V43M14 20C19 20 23 21 26 23M14 27C19 27 23 28 26 30M50 20C45 20 41 21 38 23M50 27C45 27 41 28 38 30M16 58L40 42M48 58L24 42',
  // Two rings.
  nikah: 'M24 26A16 16 0 1 0 24 58A16 16 0 1 0 24 26ZM40 26A16 16 0 1 1 33 55M40 26A16 16 0 0 0 31 29M24 26L18 17L21 11H27L30 17ZM18 17H30',
  // People sitting together under an arch.
  gatherings: 'M4 58V26C4 16 24 16 32 4C40 16 60 16 60 26V58M20 34A5 5 0 1 0 20 44A5 5 0 1 0 20 34ZM44 34A5 5 0 1 0 44 44A5 5 0 1 0 44 34ZM32 26A5 5 0 1 0 32 36A5 5 0 1 0 32 26ZM10 58C11 50 15 48 20 48C25 48 29 50 30 58M34 58C35 50 39 48 44 48C49 48 53 50 54 58M27 43C28 41 30 40 32 40C34 40 36 41 37 43'
};

export const ServiceDrawing = ({ service }: { service: Service }) => <Drawing className="h-20 w-20 md:h-24 md:w-24"><path d={SERVICE_DRAWINGS[service]} /></Drawing>;
