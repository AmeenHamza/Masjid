import { MASJID_TIME_ZONE } from '@/lib/calculations';

/** Date and time in Karachi, wherever the admin's device is. */
export function formatDateTime(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'ur' ? 'ur-PK' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: MASJID_TIME_ZONE }).format(new Date(value));
}
