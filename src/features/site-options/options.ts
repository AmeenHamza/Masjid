import type { SunRule } from '@/features/prayer-times/maghrib';

/** How a past prayer that nobody marked is shown. */
export const UNMARKED_RULES = ['Present', 'NotMarked'] as const;
export type UnmarkedRule = (typeof UNMARKED_RULES)[number];

export type MaghribRule = SunRule & {
  /** Automatic follows the sun; manual uses the time saved with the other prayer times. */
  mode: 'automatic' | 'manual';
};

export type SiteOptions = { unmarked: UnmarkedRule; maghrib: MaghribRule };
