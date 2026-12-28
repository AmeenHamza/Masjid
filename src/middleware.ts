import { NextResponse, type NextRequest } from 'next/server';
import { isRecordsPage, RECORDS_PAGE_FILTERS } from '@/features/records-pages/filters';

const LANGUAGE_COOKIE = 'NEXT_LOCALE';

/**
 * Every page exists once per language below /en and /ur, so both can be stored.
 * Visitors keep one short address: the language they chose decides which copy
 * they get. /ur/... opens the Urdu page directly, for links and search engines.
 */
export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const [, inAddress, path = '/'] = /^(?:\/(en|ur)(?=\/|$))?(\/.*)?$/.exec(url.pathname) ?? [];
  const isAdmin = path === '/admin' || path.startsWith('/admin/');
  const chosen = request.cookies.get(LANGUAGE_COOKIE)?.value === 'ur' ? 'ur' : 'en';
  // The admin panel has its own addresses: /admin is English and /ur/admin is Urdu.
  const locale = inAddress ?? (isAdmin ? 'en' : chosen);

  const page = path.slice(1);
  const isFiltered = isRecordsPage(page) && RECORDS_PAGE_FILTERS[page].some((key) => url.searchParams.get(key));
  url.pathname = `/${locale}${isFiltered ? '/filtered' : ''}${path === '/' ? '' : path}`;

  const response = NextResponse.rewrite(url);
  // Links on the page have no language in them, so remember the one that was opened.
  if (inAddress && !isAdmin && inAddress !== chosen) {
    response.cookies.set(LANGUAGE_COOKIE, inAddress, { path: '/', maxAge: 31_536_000, sameSite: 'lax' });
  }
  return response;
}

export const config = { matcher: ['/((?!api/|_next/|_vercel/|icon|.*\\..*).*)'] };
