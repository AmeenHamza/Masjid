import type { ContentValues } from '@/features/home-content/parts';
import type { Locale } from '@/i18n/config';

/** The text in the visitor's language, or in the other one while only that is written. */
export function readText(values: ContentValues, name: string, locale: Locale): string {
  const [first, second] = locale === 'ur' ? ['Ur', 'En'] : ['En', 'Ur'];
  return String(values[`${name}${first}`] || values[`${name}${second}`] || '');
}

export const readValue = (values: ContentValues, name: string) => String(values[name] ?? '');
