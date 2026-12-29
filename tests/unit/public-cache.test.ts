import { afterEach, expect, it, vi } from 'vitest';

const cleared: string[] = [];
const later: Array<() => Promise<unknown>> = [];
vi.mock('next/cache', () => ({ revalidateTag: (tag: string) => cleared.push(tag) }));
vi.mock('@/server/run-later', () => ({ runLater: (_name: string, work: () => Promise<unknown>) => later.push(work) }));

import { publicCache } from '@/features/public-site/server/public-cache';
import { revalidatePublicData } from '@/features/public-site/server/revalidate-public';

afterEach(() => vi.useRealTimers());

it('clears stored data twice after a save, never with the same tag, because Next.js ignores a repeated one', async () => {
  vi.useFakeTimers();
  revalidatePublicData('projects');
  const first = [...cleared];
  expect(first).toEqual(['public-projects', 'public-summary-metrics']);
  const second = later[0]();
  await vi.runAllTimersAsync();
  await second;
  expect(new Set(cleared).size).toBe(4);
  // Each of the two calls reaches the stored data.
  for (const tag of first) {
    const { tags } = publicCache(tag);
    expect(tags.filter((name) => first.includes(name))).toHaveLength(1);
    expect(tags.filter((name) => cleared.slice(2).includes(name))).toHaveLength(1);
  }
});
