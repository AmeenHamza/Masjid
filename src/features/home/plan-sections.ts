import type { MovableSection } from '@/features/visibility/public-parts';

/** The records behind the figures. Without any of them, the section has nothing to show. */
export const ACCOUNT_PAGES = ['income', 'expense', 'donations', 'shop', 'fitrah'] as const;

export type Tone = 'marble' | 'wall' | 'deep';
export type Edge = 'none' | 'carved' | 'arches';
export type Band = { tone: Tone; edge: Edge; /** The next section has a picture that reaches into this one. */ hasRoomBelow: boolean };

/** The only green one. */
const DEEP: MovableSection = 'home-donate';
const REACHES_UP: readonly MovableSection[] = ['home-madrasa', 'home-history'];

/** Gives neighbours different grounds and different edges, whatever the order and whatever is hidden. */
export function planSections(sections: readonly MovableSection[]): Array<{ section: MovableSection; band: Band }> {
  let light: Tone = 'wall';
  return sections.map((section, index) => {
    if (section !== DEEP) light = light === 'wall' ? 'marble' : 'wall';
    const next = sections[index + 1];
    return {
      section,
      band: {
        tone: section === DEEP ? 'deep' : light,
        edge: index === 0 ? 'none' : index % 2 ? 'carved' : 'arches',
        hasRoomBelow: Boolean(next && REACHES_UP.includes(next))
      }
    };
  });
}
