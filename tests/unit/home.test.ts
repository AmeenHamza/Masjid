import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));

import en from '../../messages/en.json';
import ur from '../../messages/ur.json';
import { groupNumber, listDonationMethods } from '@/features/home/donation-methods';
import { planSections } from '@/features/home/plan-sections';
import { CONTENT_FIELDS, DONATE_PART } from '@/features/home-content/parts';
import { readText } from '@/features/home-content/read-text';
import { SAMPLE_CONTENT } from '@/features/home-content/sample-content';
import { CONTENT_SCHEMAS, isValidIban } from '@/features/home-content/schemas';
import { chooseContent } from '@/features/home-content/server/public-content';
import { completeOrder, HOME_SECTIONS, MOVABLE_SECTIONS } from '@/features/visibility/public-parts';
import { formatLongDate, getHijriDate } from '@/lib/calculations';

afterEach(() => vi.unstubAllEnvs());

/** The example of the IBAN registry, not an account of the masjid. */
const EXAMPLE_IBAN = 'PK36SCBL0000001123456702';

describe('the Islamic date', () => {
  it('is calculated, and moved by the days the admin chose', () => {
    expect(getHijriDate('2026-12-29')).toEqual({ day: 20, month: 7, year: 1448 });
    expect(getHijriDate('2026-12-29', -1)).toEqual({ day: 19, month: 7, year: 1448 });
    expect(getHijriDate('2026-02-18')).toEqual({ day: 1, month: 9, year: 1447 });
    // Over the end of a month, whatever its length.
    expect(getHijriDate('2026-02-18', -1).month).toBe(8);
  });
  it('has a name for every month, and the normal date names its weekday', () => {
    expect(Object.keys(en.hijri.months)).toHaveLength(12);
    expect(Object.keys(ur.hijri.months)).toHaveLength(12);
    expect(formatLongDate('2026-12-29')).toBe('Tuesday, 29 December 2026');
    expect(formatLongDate('2026-12-29', 'ur')).toContain('29 دسمبر');
  });
});

describe('the order of the sections', () => {
  it('is the normal one until a super admin changes it', () => {
    expect(completeOrder()).toEqual([...MOVABLE_SECTIONS]);
    expect(completeOrder([])).toEqual([...MOVABLE_SECTIONS]);
  });
  it('keeps a saved order, drops unknown names and puts new sections after their usual neighbour', () => {
    const order = completeOrder(['home-gallery', 'nonsense', 'home-today', 'home-today', 'home-projects']);
    expect([...order].sort()).toEqual([...MOVABLE_SECTIONS].sort());
    expect(order.filter((section) => ['home-gallery', 'home-today', 'home-projects'].includes(section))).toEqual(['home-gallery', 'home-today', 'home-projects']);
    expect(order[order.indexOf('home-today') + 1]).toBe('home-staff');
  });
  it('gives neighbours different grounds and edges, in any order and with any of them hidden', () => {
    for (const hidden of [[], ['home-staff'], ['home-donate'], ['home-today', 'home-projects', 'home-history']]) {
      for (const order of [MOVABLE_SECTIONS, [...MOVABLE_SECTIONS].reverse()]) {
        const plan = planSections(order.filter((section) => !hidden.includes(section)));
        plan.slice(1).forEach(({ band }, index) => {
          expect(band.tone).not.toBe(plan[index].band.tone);
          expect(band.edge).not.toBe(plan[index].band.edge);
        });
        expect(plan.filter(({ band }) => band.tone === 'deep').map(({ section }) => section)).toEqual(hidden.includes('home-donate') ? [] : ['home-donate']);
      }
    }
  });
});

describe('sample content', () => {
  const parts = ['madrasa', 'history', 'services', 'donate'] as const;

  it('stands in for missing texts everywhere but on the live site', () => {
    for (const part of parts) expect(chooseContent({}, part)).toEqual({ values: SAMPLE_CONTENT[part], isSample: true });
    vi.stubEnv('NODE_ENV', 'production');
    for (const environment of [{ VERCEL_ENV: 'production' }, { VERCEL_ENV: '', APP_ENV: 'production' }, { VERCEL_ENV: '', APP_ENV: '' }]) {
      Object.entries(environment).forEach(([name, value]) => vi.stubEnv(name, value));
      for (const part of parts) expect(chooseContent({}, part)).toBeNull();
    }
  });
  it('gives way to real content, and is not shown when the content cannot be read', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(chooseContent({ madrasa: { textEn: 'Real' } }, 'madrasa')).toEqual({ values: { textEn: 'Real' }, isSample: false });
    // A picture, a link or a bank without a number is not enough.
    expect(chooseContent({ madrasa: { textEn: '', imageUrl: 'https://pictures.test/a.jpg' } }, 'madrasa')).toBeNull();
    expect(chooseContent({ donate: { bankName: 'Bank', noteEn: 'Note' } }, 'donate')).toBeNull();
    vi.unstubAllEnvs();
    expect(chooseContent(null, 'donate')).toBeNull();
  });
  it('says that it is a sample, and has no number that looks real', () => {
    const texts = parts.flatMap((part) => Object.entries(SAMPLE_CONTENT[part]).filter(([name]) => !/Year$|Url$/.test(name)).map(([, value]) => String(value)));
    for (const text of texts) expect(text).toMatch(/sample|نمونہ/i);
    expect(JSON.stringify(SAMPLE_CONTENT.donate)).not.toMatch(/\d/);
  });
});

describe('the accounts for donations', () => {
  const check = (values: object) => CONTENT_SCHEMAS.donate.safeParse(values);

  it('finds typing mistakes in an IBAN and in mobile numbers', () => {
    expect(isValidIban(EXAMPLE_IBAN)).toBe(true);
    expect(isValidIban(EXAMPLE_IBAN.replace('702', '720'))).toBe(false);
    const bank = { bankName: 'Bank', bankTitle: 'Masjid' };
    expect(check({ ...bank, bankIban: 'pk36 scbl 0000 0011 2345 6702' }).data).toMatchObject({ bankIban: EXAMPLE_IBAN });
    expect(check({ ...bank, bankIban: EXAMPLE_IBAN.replace('702', '720') }).success).toBe(false);
    expect(check({ ...bank, bankAccount: 'SAMPLE' }).success).toBe(false);
    expect(check({ easypaisaTitle: 'Masjid', easypaisaNumber: '0300-0000000' }).data).toMatchObject({ easypaisaNumber: '03000000000' });
    expect(check({ easypaisaTitle: 'Masjid', easypaisaNumber: '0300-000000' }).success).toBe(false);
  });
  it('needs the name of the owner with every number, and may be emptied', () => {
    expect(check({ jazzcashNumber: '03000000000' }).error?.flatten().fieldErrors).toHaveProperty('jazzcashTitle');
    expect(check({ bankAccount: '12345678', bankTitle: 'Masjid' }).error?.flatten().fieldErrors).toHaveProperty('bankName');
    expect(check({ bankName: '', bankTitle: '', bankAccount: '', bankIban: '', easypaisaNumber: '', jazzcashNumber: '' }).success).toBe(true);
  });
  it('lists only what has a number, grouped to be compared by eye', () => {
    const methods = listDonationMethods({ bankName: 'Bank', bankTitle: 'Masjid', bankIban: EXAMPLE_IBAN, easypaisaTitle: 'Masjid' });
    expect(methods.map(({ key }) => key)).toEqual(['bank']);
    expect(groupNumber(methods[0].numbers[0])).toBe('PK36 SCBL 0000 0011 2345 6702');
    expect(groupNumber({ kind: 'mobileNumber', value: '03000000000' })).toBe('0300 0000000');
    expect(groupNumber({ kind: 'mobileNumber', value: 'SAMPLE-NUMBER' })).toBe('SAMPLE-NUMBER');
  });
});

describe('texts in two languages', () => {
  it('fall back to the other language', () => {
    expect(readText({ textEn: 'English', textUr: 'اردو' }, 'text', 'ur')).toBe('اردو');
    expect(readText({ textEn: 'English', textUr: '' }, 'text', 'ur')).toBe('English');
    expect(readText({}, 'text', 'en')).toBe('');
  });
  it('have a name for every field and every section in both languages', () => {
    const names = Object.values(CONTENT_FIELDS).flat().map((field) => field.name);
    for (const messages of [en, ur]) {
      expect(names.filter((name) => !(name in messages.fields))).toEqual([]);
      expect(HOME_SECTIONS.filter((section) => !(section in messages.visibility.parts))).toEqual([]);
      expect(Object.keys(messages.homeContent)).toContain(DONATE_PART);
    }
  });
});
