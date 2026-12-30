import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import ur from '../../messages/ur.json';
import { resourceMap } from '@/features/admin/server/resource-map';
import { heroSlideSchema, projectSchema } from '@/features/admin/validators';
import { buildShopReportTotals, summarizeShopBalances } from '@/features/shops/shop-report';
import { formatPeriod, getProjectProgress, getShopBalances } from '@/lib/calculations';

describe('project progress', () => {
  it('has no percentage without a target', () => {
    expect(getProjectProgress({ collectedAmount: 5000 })).toEqual({ collected: 5000, target: 0, remaining: 0, percent: null });
    expect(getProjectProgress({ collectedAmount: 5000, targetAmount: 0 }).percent).toBeNull();
    expect(getProjectProgress({}).collected).toBe(0);
  });
  it('keeps the true figures when more than the target was collected, and never rounds up to 100%', () => {
    expect(getProjectProgress({ collectedAmount: 40000, targetAmount: 100000 })).toEqual({ collected: 40000, target: 100000, remaining: 60000, percent: 40 });
    expect(getProjectProgress({ collectedAmount: 26500, targetAmount: 25000 })).toMatchObject({ percent: 106, remaining: 0 });
    expect(getProjectProgress({ collectedAmount: 99999, targetAmount: 100000 }).percent).toBe(99);
  });
});

describe('what shops owe', () => {
  const row = (shopName: string, month: number, debtAmount: number, extra = {}) => ({ shopName, ownerName: 'T', month, year: 2026, debtAmount, paymentAmount: 0, ...extra });
  const records = [
    row('One', 6, 1000), row('One', 7, 2000),
    row('Skipped', 5, 700), row('Skipped', 6, 900),
    row('Left', 5, 5000), row('Left', 6, 6000, { vacated: true }),
    row('Later', 8, 300)
  ];
  const july = { month: 7, year: 2026 };

  it('counts every shop once, shows vacated debt separately and lists shops without an entry', () => {
    const balances = getShopBalances(records, july);
    expect(balances.total).toBe(2000 + 900 + 6000);
    expect(balances.vacated).toBe(6000);
    expect(balances.withoutEntry.map((record) => record.shopName)).toEqual(['Skipped']);
  });
  it('counts what is owed now without a month', () => {
    expect(getShopBalances(records)).toEqual({ total: 9200, vacated: 6000, credit: 0, withoutEntry: [] });
  });
  it('treats a shop as vacated in earlier months too, so its debt is not mistaken for current rent', () => {
    expect(getShopBalances(records, { month: 5, year: 2026 })).toMatchObject({ total: 5700, vacated: 5000 });
  });
  it('gives the page and the PDF the same figures', () => {
    const listed = records.filter((record) => record.month === 7);
    expect(buildShopReportTotals({ listed, chosen: records, month: 7, year: 2026, allShops: true })).toEqual([
      { label: 'Total Received Amount', value: 0 },
      { label: 'Balance of the entries listed', value: 2000 },
      { label: 'Owed by all shops up to July 2026', value: 8900 },
      { label: 'Of this, owed by vacated shops', value: 6000 }
    ]);
    const summary = summarizeShopBalances(records, 7, 2026);
    expect(summary).toMatchObject({ total: 8900, vacated: 6000, withoutEntry: [{ name: 'Skipped — T', month: 6, balance: 900 }] });
    expect(summarizeShopBalances(records, 0, 2026)).toMatchObject({ period: { month: 12, year: 2026 }, withoutEntry: [] });
  });
});

describe('addresses typed by an admin', () => {
  const slide = (imageUrl: string, linkUrl = '') => heroSlideSchema.safeParse({ title: 'A', imageUrl, linkUrl }).success;
  it('allow web addresses and files of this site, and nothing that runs code', () => {
    expect(slide('https://example.test/a.jpg', 'https://example.test')).toBe(true);
    expect(slide('/sample/a.jpg', '/projects')).toBe(true);
    for (const bad of ['javascript:alert(1)', '//evil.test/a.jpg', '/\\evil.test', 'a.jpg', '']) expect(slide(bad), bad).toBe(false);
    expect(slide('/a.jpg', 'javascript:alert(1)')).toBe(false);
    expect(projectSchema.safeParse({ title: 'A', description: 'B', status: 'Upcoming', imageUrl: '' }).success).toBe(true);
  });
});

describe('English and Urdu text', () => {
  const keys = (value: object, path = ''): string[] => Object.entries(value).flatMap(([key, child]) => (typeof child === 'object' ? keys(child, `${path}${key}.`) : child ? [path + key] : []));
  it('covers the same things in both languages', () => expect(keys(ur).sort()).toEqual(keys(en).sort()));
  it('names every section and field that the history can show', () => {
    const internal = /^(_id|addedBy|createdAt|updatedAt|deleted\w*|deleteGroup|rentHistory.*|monthsDue)$/;
    for (const [resource, { model }] of Object.entries(resourceMap)) {
      expect(en.sections).toHaveProperty([resource]);
      for (const field of Object.keys((model as unknown as { schema: { paths: object } }).schema.paths)) if (!internal.test(field)) expect(en.fields).toHaveProperty([field]);
    }
  });
  it('formats months in both', () => {
    expect(formatPeriod({ month: 7, year: 2026 })).toBe('July 2026');
    expect(formatPeriod({ month: 7, year: 2026 }, 'ur')).toBe('جولائی 2026');
  });
});
