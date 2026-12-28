import { PUBLIC_PAGES, type PublicPart } from '@/features/visibility/public-parts';

/** Home and every public page that visitors may open. The keys are also the names of their texts. */
export const getPublicLinks = (hidden: readonly PublicPart[]) => [
  { key: 'home' as const, href: '/' },
  ...PUBLIC_PAGES.filter((page) => !hidden.includes(page)).map((page) => ({ key: page, href: `/${page}` }))
];
