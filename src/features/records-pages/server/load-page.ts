import 'server-only';
import type { Filters, RecordsPageKey } from '@/features/records-pages/filters';
import { loadDonationsPage, loadExpensePage, loadIncomePage } from '@/features/records-pages/server/finance-pages';
import { loadFitrahPage, loadRamadanPage } from '@/features/records-pages/server/ramadan-pages';
import { loadShopPage } from '@/features/records-pages/server/shop-page';
import type { RecordsPage } from '@/features/records-pages/types';
import type { Locale } from '@/i18n/config';

const LOADERS: Record<RecordsPageKey, (locale: Locale, filters: Filters) => Promise<RecordsPage | null>> = {
  income: loadIncomePage,
  expense: loadExpensePage,
  shop: loadShopPage,
  donations: loadDonationsPage,
  ramadan: loadRamadanPage,
  fitrah: loadFitrahPage
};

/** Null while the records cannot be read. A hidden page does not exist. */
export const loadRecordsPage = (page: RecordsPageKey, locale: Locale, filters: Filters) => LOADERS[page](locale, filters);
