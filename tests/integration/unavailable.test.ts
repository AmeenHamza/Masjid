import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load, revalidateTag: () => undefined }));
vi.mock('@/features/prayer-times/server/sun-times', () => ({ getMaghribTime: async () => null, getSunTimes: async () => null }));

import { GET as getHome } from '@/app/api/public/home/route';
import { GET as getProjectsApi } from '@/app/api/public/projects/route';
import { GET as getAttendance } from '@/app/api/public/staff-attendance/route';
import { GET as getSettingsApi } from '@/app/api/public/settings/route';
import { getActivePrayerKey } from '@/features/prayer-times/prayer-activity';
import * as data from '@/features/public-site/server/public-data';

afterEach(() => vi.unstubAllEnvs());

describe.each([
  ['cannot be reached', 'mongodb://127.0.0.1:1/masjid_test?serverSelectionTimeoutMS=200'],
  ['is not set up', '']
])('when the database %s', (_, uri) => {
  it('gives no figures, records, times or contact details at all', async () => {
    vi.stubEnv('TEST_MONGO_URI', uri);
    vi.stubEnv('MONGO_URI', '');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(await data.getSummaryMetrics()).toBeNull();
    for (const load of [data.getShopRecords, data.getIncomeRecords, data.getExpenseRecords, data.getDonationRecords, data.getProjects, data.getGallery, data.getHeroSlides, data.getFitrahRecords, data.getRamadanDonationRecords, data.getRamadanExpenseRecords]) {
      expect(await load()).toBeNull();
    }
    expect(Object.values(await data.getTodayPrayerTimes())).toEqual(['', '', '', '', '', '']);
    expect(await data.getSiteSettings()).toMatchObject({ phone: '' });
    expect(JSON.stringify(await data.getSiteSettings())).not.toMatch(/1234567|info@/);

    const home = await getHome();
    expect(home.status).toBe(503);
    expect(await home.json()).toMatchObject({ ok: false, metrics: null });
    expect((await getProjectsApi()).status).toBe(503);
    // Never "everyone is absent".
    expect((await getAttendance()).status).toBe(503);
    expect((await getSettingsApi()).status).toBe(200);
  });
});

it('marks no prayer as current when no time is known', () => {
  expect(getActivePrayerKey({ fajr: '', isha: '' }, new Date(), 'Asia/Karachi')).toBeNull();
});

it('waits for the database once per page, and tries again a little later', async () => {
  vi.stubEnv('TEST_MONGO_URI', 'mongodb://127.0.0.1:1/masjid_test?serverSelectionTimeoutMS=200');
  vi.stubEnv('MONGO_URI', '');
  const { default: mongoose } = await import('mongoose');
  const { connectToDatabase } = await import('@/server/db/connect');
  const connect = vi.spyOn(mongoose, 'connect');
  const clock = vi.spyOn(Date, 'now');
  const start = Date.now() + 60_000;

  clock.mockReturnValue(start);
  await expect(connectToDatabase()).rejects.toThrow();
  await expect(connectToDatabase()).rejects.toThrow();
  expect(connect).toHaveBeenCalledTimes(1);
  clock.mockReturnValue(start + 3_001);
  await expect(connectToDatabase()).rejects.toThrow();
  expect(connect).toHaveBeenCalledTimes(2);
  vi.restoreAllMocks();
});
