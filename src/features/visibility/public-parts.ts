/** Pages a super admin can hide. Home is always shown. */
export const PUBLIC_PAGES = ['income', 'expense', 'shop', 'donations', 'ramadan', 'fitrah', 'projects', 'gallery'] as const;
export type PublicPage = (typeof PUBLIC_PAGES)[number];

/** The sections a super admin can put in another order, in the order they have until somebody does. */
export const MOVABLE_SECTIONS = [
  'home-today', 'home-staff', 'home-totals', 'home-madrasa', 'home-projects', 'home-donate', 'home-history', 'home-services', 'home-pictures', 'home-gallery'
] as const;
export type MovableSection = (typeof MOVABLE_SECTIONS)[number];

/** Parts of the Home page. The prayer times open it and the visit section closes it, always. */
export const HOME_SECTIONS = ['home-prayer-times', ...MOVABLE_SECTIONS, 'home-visit'] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export type PublicPart = PublicPage | HomeSection;
export const PUBLIC_PARTS: readonly PublicPart[] = [...PUBLIC_PAGES, ...HOME_SECTIONS];

/** Every section exactly once: a section the saved order does not know follows the one it normally follows. */
export function completeOrder(saved: readonly string[] = []): MovableSection[] {
  const order = MOVABLE_SECTIONS.filter((section) => saved.includes(section)).sort((a, b) => saved.indexOf(a) - saved.indexOf(b));
  if (!order.length) return [...MOVABLE_SECTIONS];
  MOVABLE_SECTIONS.forEach((section, index) => {
    if (!order.includes(section)) order.splice(index ? order.indexOf(MOVABLE_SECTIONS[index - 1]) + 1 : 0, 0, section);
  });
  return order;
}
