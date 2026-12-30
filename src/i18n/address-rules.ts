import { RECORDS_PAGE_FILTERS } from '../features/records-pages/filters';

/**
 * Every page exists once per language below /en and /ur, so both can be stored.
 * Visitors keep one short address: the language they chose decides which copy
 * they get. /ur/... opens the Urdu page directly, for links and search engines.
 *
 * These are plain rules for next.config.ts and not a middleware on purpose: the
 * host follows them where the visitor arrives. A middleware is a program that
 * runs before every stored page and, on the free plan, can run far away.
 */
type Condition = { type: 'query' | 'cookie'; key: string; value: string };
type Rule = { source: string; destination: string; has?: Condition[] };

export const LANGUAGE_COOKIE = 'NEXT_LOCALE';

const CHOSE_URDU: Condition = { type: 'cookie', key: LANGUAGE_COOKIE, value: 'ur' };
/** Everything but files, the API and addresses that already name a language. */
const SHORT_ADDRESS = '/:rest((?!api/|_next/|_vercel/|icon|(?:en|ur)(?:/|$)|.*\\..*).*)';
/** The admin panel has its own addresses: /admin is English and /ur/admin is Urdu. */
const SHORT_ADMIN_ADDRESS = '/:rest(admin|admin/.*)';

/** For each filter, the pages that know it: `month` → income|expense|shop|donations. */
function getPagesByFilter() {
  const pages = new Map<string, string[]>();
  for (const [page, filters] of Object.entries(RECORDS_PAGE_FILTERS)) {
    for (const filter of filters) pages.set(filter, [...(pages.get(filter) ?? []), page]);
  }
  return Array.from(pages, ([filter, names]) => ({ isChosen: { type: 'query', key: filter, value: '.+' } as Condition, names: names.join('|') }));
}

export function getAddressRules(): Rule[] {
  // A page with a chosen filter is put together on request; all others are stored ready-made.
  const filtered = getPagesByFilter().flatMap(({ isChosen, names }): Rule[] => [
    { source: `/:language(en|ur)/:section(${names})`, has: [isChosen], destination: '/:language/filtered/:section' },
    { source: `/:section(${names})`, has: [isChosen, CHOSE_URDU], destination: '/ur/filtered/:section' },
    { source: `/:section(${names})`, has: [isChosen], destination: '/en/filtered/:section' }
  ]);
  return [
    ...filtered,
    { source: SHORT_ADMIN_ADDRESS, destination: '/en/:rest' },
    { source: '/', has: [CHOSE_URDU], destination: '/ur' },
    { source: '/', destination: '/en' },
    { source: SHORT_ADDRESS, has: [CHOSE_URDU], destination: '/ur/:rest' },
    { source: SHORT_ADDRESS, destination: '/en/:rest' }
  ];
}

/** Followed only when no such file exists: /favicon.ico is a missing page, not a language. */
export const MISSING_FILE_RULE: Rule = { source: '/:file([^/]+\\.[^/]+)', destination: '/en/:file' };
