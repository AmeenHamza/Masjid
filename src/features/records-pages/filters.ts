/**
 * The choices a visitor can make on each public records page, as they appear
 * in its address. Addresses without any of them are cached pages; the others
 * are put together on request. Also used by next.config.ts, so no imports here.
 */
export const RECORDS_PAGE_FILTERS = {
  income: ['source', 'month', 'year', 'page'],
  expense: ['category', 'month', 'year', 'page'],
  shop: ['shopName', 'name', 'month', 'year', 'page'],
  donations: ['view', 'month', 'year', 'page'],
  ramadan: ['view', 'year', 'page'],
  fitrah: ['view', 'page']
} as const;

export type RecordsPageKey = keyof typeof RECORDS_PAGE_FILTERS;
export type Filters = Record<string, string | undefined>;

export const isRecordsPage = (value: string): value is RecordsPageKey => Object.hasOwn(RECORDS_PAGE_FILTERS, value);

/** Keeps the known filters of a page, each once and trimmed. */
export function readFilters(page: RecordsPageKey, params: Record<string, string | string[] | undefined> | URLSearchParams): Filters {
  const get = (key: string) => {
    const value = params instanceof URLSearchParams ? params.get(key) : params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  };
  return Object.fromEntries(RECORDS_PAGE_FILTERS[page].map((key) => [key, get(key)]));
}

/** The address of a page with these filters; empty ones are left out. */
export function filterHref(page: RecordsPageKey, filters: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams(Object.entries(filters).flatMap(([key, value]) => (value === undefined || value === '' ? [] : [[key, String(value)]])));
  return query.size ? `/${page}?${query}` : `/${page}`;
}
