import { describe, expect, it, vi } from 'vitest';
import { countClearShops, countFamilies } from '@/lib/calculations';

const shop = (shopName: string, ownerName: string, month: number, debtAmount: number, year = 2026) => ({ shopName, ownerName, month, year, debtAmount, paymentAmount: 0, monthlyRent: 5000 });

/** Three shops with ten months of entries; five of the entries owe nothing. */
const RECORDS = [
  shop('Shop 1', 'A', 8, 0), shop('Shop 1', 'A', 9, 0), shop('Shop 1', 'A', 10, 0), shop('Shop 1', 'A', 11, 0),
  shop('Shop 2', 'B', 8, 0), shop('Shop 2', 'B', 9, 3000), shop('Shop 2', 'B', 10, 6000), shop('Shop 2', 'B', 11, 9000),
  shop('Shop 3', 'C', 8, 2000), shop('Shop 3', 'C', 9, 4000)
];

vi.mock('@/features/public-site/server/public-data', () => ({ getShopRecords: async () => RECORDS }));
vi.mock('@/features/visibility/server/visibility', () => ({ loadPublicPage: (_part: string, load: () => unknown) => load() }));
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }));

describe('clear shops', () => {
  it('counts shops by their newest balance, not entries', () => {
    expect(countClearShops(RECORDS)).toBe(1);
    expect(countClearShops(RECORDS, { month: 8, year: 2026 })).toBe(2);
    expect(countClearShops(RECORDS, { month: 7, year: 2026 })).toBe(0);
  });

  it('takes the present tenant of a shop, and counts a shop with several tenants once', () => {
    expect(countClearShops([shop('Shop 1', 'Old', 3, 0), shop('Shop 1 ', 'New', 8, 0)])).toBe(1);
    expect(countClearShops([shop('Shop 1', 'Old', 3, 0), shop('Shop 1', 'New', 8, 700)])).toBe(0);
    expect(countClearShops([shop('Shop 1', 'Old', 8, 700), shop('Shop 1', 'New', 8, 0)])).toBe(0);
  });

  it('shows the same on the Shop page', async () => {
    const { loadShopPage } = await import('@/features/records-pages/server/shop-page');
    const clear = async (month: string, year: string) => (await loadShopPage('en', { month, year }))!.figures.find((figure) => figure.label === 'clearShops')!.value;
    expect(await clear('0', '0')).toBe('1');
    expect(await clear('11', '2026')).toBe('1');
    expect(await clear('8', '2026')).toBe('2');
  });
});

describe('families', () => {
  const family = (familyName: string, membersCount: number, year: number) => ({ familyName, membersCount, year });

  it('counts each family once over the years, with its newest number of members', () => {
    expect(countFamilies([family('Khan', 4, 2025), family('khan ', 5, 2026), family('Ali', 3, 2026)])).toEqual({ families: 2, members: 8 });
    expect(countFamilies([family('Khan', 5, 2026), family('Khan', 5, 2026)])).toEqual({ families: 1, members: 5 });
    expect(countFamilies([])).toEqual({ families: 0, members: 0 });
  });
});
