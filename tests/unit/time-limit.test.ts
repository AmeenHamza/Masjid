import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load }));

import { loadOrNull } from '@/features/public-site/server/load-or-null';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('the time limit for the records of a page', () => {
  it('gives up after six seconds when the database never answers', async () => {
    vi.useFakeTimers();
    vi.stubEnv('TEST_MONGO_URI', 'mongodb://127.0.0.1:1/masjid_test');
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let result: unknown = 'waiting';
    void loadOrNull('Test', () => new Promise(() => undefined)).then((value) => { result = value; });
    await vi.advanceTimersByTimeAsync(5_900);
    expect(result).toBe('waiting');
    await vi.advanceTimersByTimeAsync(200);
    expect(result).toBeNull();
    expect(log).toHaveBeenCalledOnce();
  });

  it('does not touch an answer that comes in time', async () => {
    vi.stubEnv('TEST_MONGO_URI', 'mongodb://127.0.0.1:1/masjid_test');
    expect(await loadOrNull('Test', async () => 0)).toBe(0);
  });
});
