import type { ReactNode } from 'react';
import { locales } from '@/i18n/config';

/**
 * Every page is made while building, so even the first visitor after a new
 * version gets a stored one. If the database cannot be read then, the page says
 * so and is made again a few seconds later.
 */
export const generateStaticParams = () => locales.map((locale) => ({ locale }));

export default function PublicLayout({ children }: { children: ReactNode }) {
  return children;
}
