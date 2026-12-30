import type { MetadataRoute } from 'next';
import { PUBLIC_PAGES } from '@/features/visibility/public-parts';
import { getHiddenParts } from '@/features/visibility/server/visibility';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const lastModified = new Date();
  const hidden = (await getHiddenParts()) ?? PUBLIC_PAGES;

  // The addresses visitors see. The language is a choice on the page, not part of the address.
  return ['', ...PUBLIC_PAGES.filter((page) => !hidden.includes(page))].map((page) => ({ url: `${baseUrl}/${page}`, lastModified }));
}
