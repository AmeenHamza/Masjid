import type { ReactNode } from 'react';
import type { Band } from '@/features/home/plan-sections';

const GROUNDS = { marble: 'bg-page', wall: 'bg-surface', deep: 'bg-deep text-on-night' };
const EDGE_COLORS = { marble: 'text-page', wall: 'text-surface', deep: 'text-deep' };
const EDGES = { carved: 'carved-edge', arches: 'arcade-edge' };

type Props = { band: Band; /** For a section with a picture that reaches over its edges. */ isOverlapping?: boolean; /** Close to the first screen, and with a notice that must lie above the next section. */ isNear?: boolean; label?: string; className?: string; children: ReactNode };

/** One section of the Home page. Its upper edge stands on the section before it. */
export function HomeBand({ band: { tone, edge, hasRoomBelow }, label, isOverlapping = false, isNear = false, className = '', children }: Props) {
  return (
    <section aria-label={label} className={`relative ${GROUNDS[tone]} ${className}`}>
      {edge === 'none' ? null : <div aria-hidden="true" className={`absolute inset-x-0 bottom-full ${EDGES[edge]} ${EDGE_COLORS[tone]}`} />}
      <div className={`gutter ${isNear ? '' : isOverlapping ? 'far-below-overlapping' : 'far-below'} pt-14 md:pt-20 ${hasRoomBelow ? 'pb-36 md:pb-56' : 'pb-20 md:pb-32'}`}>{children}</div>
    </section>
  );
}
