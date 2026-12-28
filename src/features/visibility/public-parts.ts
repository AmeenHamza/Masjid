/** Pages a super admin can hide. Home is always shown. */
export const PUBLIC_PAGES = ['income', 'expense', 'shop', 'donations', 'ramadan', 'fitrah', 'projects', 'gallery'] as const;
export type PublicPage = (typeof PUBLIC_PAGES)[number];

/** Parts of the Home page. */
export const HOME_SECTIONS = ['home-pictures', 'home-prayer-times', 'home-staff', 'home-totals', 'home-projects', 'home-gallery'] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export type PublicPart = PublicPage | HomeSection;
export const PUBLIC_PARTS: readonly PublicPart[] = [...PUBLIC_PAGES, ...HOME_SECTIONS];
