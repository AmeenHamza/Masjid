import { afterEach, expect, it, vi } from 'vitest';
import { getMaghribTime, getSunTimes } from '@/features/prayer-times/server/sun-times';

vi.mock('next/cache', () => ({ unstable_cache: (read: unknown) => read }));
const answer = (timings: Record<string, string>) => vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: { timings } })));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('reads Maghrib and sunrise from the same answer', async () => {
  answer({ Maghrib: '17:51', Sunrise: '7:16 (PKT)' });
  expect(await getSunTimes()).toEqual({ maghrib: '17:51', sunrise: '07:16' });
  expect(await getMaghribTime()).toBe('17:51');
});

it('keeps Maghrib when sunrise is missing, and has neither when the source is down', async () => {
  answer({ Maghrib: '17:51' });
  expect(await getSunTimes()).toEqual({ maghrib: '17:51', sunrise: null });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  answer({ Sunrise: '07:16' });
  expect(await getSunTimes()).toBeNull();
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('no network'); }));
  expect(await getMaghribTime()).toBeNull();
});
