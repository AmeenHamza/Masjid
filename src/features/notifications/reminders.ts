import type { PrayerKey } from '@/features/prayer-times/prayer-activity';

/** How long before a prayer a visitor can be reminded. */
export const REMINDER_MINUTES = [5, 10, 15, 20, 30, 45, 60] as const;
export const DEFAULT_MINUTES = 15;
export const LONGEST_REMINDER = Math.max(...REMINDER_MINUTES);

export type Reminders = { prayers: PrayerKey[]; minutes: number };
