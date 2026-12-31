import type { Locale } from '@/i18n/config';
import { shortenText } from '@/features/content/written-words';

export const IMPORTANT = 'Important';

type Part = { name: string; label: string; max: number; /** Several lines. */ isLong?: boolean; /** Announcements had these fields before there were important notices. */ isShared?: boolean };

/** What an important notice is made of, from top to bottom. Each is stored twice, with `Ur` and `En` behind its name. */
export const NOTICE_PARTS = [
  { name: 'title', label: 'Title', max: 120, isShared: true },
  { name: 'subtitle', label: 'Subheading', max: 160 },
  { name: 'lead', label: 'Line above the big box', max: 200 },
  { name: 'big', label: 'Big line', max: 60 },
  { name: 'after', label: 'Line below the big line', max: 160 },
  { name: 'greeting', label: 'Greeting', max: 160 },
  { name: 'text', label: 'Text', max: 1000, isLong: true, isShared: true },
  { name: 'quote', label: 'Quotation', max: 600, isLong: true },
  { name: 'source', label: 'Source of the quotation', max: 160 },
  { name: 'request', label: 'Request', max: 500, isLong: true },
  { name: 'warning', label: 'Warning', max: 500, isLong: true },
  { name: 'signature', label: 'Signature', max: 160 }
] as const satisfies readonly Part[];

export type NoticePart = (typeof NOTICE_PARTS)[number]['name'];
export type Notice = Record<NoticePart, string>;
export type NoticeLanguage = 'Ur' | 'En';
export const NOTICE_LANGUAGES: readonly NoticeLanguage[] = ['Ur', 'En'];

export const partField = (name: NoticePart, language: NoticeLanguage) => `${name}${language}` as const;
export type NoticeField = ReturnType<typeof partField>;

/** The fields only an important notice has. */
export const NOTICE_ONLY_FIELDS = NOTICE_PARTS.filter((part: Part) => !part.isShared).flatMap(({ name, label, max, ...part }) => NOTICE_LANGUAGES.map((language) => ({
  name: partField(name, language),
  label: `${label} in ${language === 'Ur' ? 'Urdu' : 'English'}`,
  max,
  isLong: 'isLong' in part
})));

type Values = Partial<Record<NoticeField, unknown>>;

function readVersion(item: Values, language: NoticeLanguage) {
  return Object.fromEntries(NOTICE_PARTS.map(({ name }) => [name, String(item[partField(name, language)] ?? '').trim()])) as Notice;
}

export const hasMoreThanTitle = (notice: Notice) => NOTICE_PARTS.some(({ name }) => name !== 'title' && notice[name]);

/**
 * The notice in the language of the page, or the other language as a whole
 * when this one is not written. The two are never mixed. A heading alone does
 * not count as written while the other language says more.
 */
export function getNotice(item: Values, locale: Locale): Notice {
  const [own, other] = (locale === 'ur' ? ['Ur', 'En'] as const : ['En', 'Ur'] as const).map((language) => readVersion(item, language));
  if (hasMoreThanTitle(own)) return own;
  return hasMoreThanTitle(other) || !own.title ? other : own;
}

/** Without the stars that make words bold. */
const plain = (text: string) => text.replace(/\*([^*\n]+)\*/g, '$1');
const withoutPictures = (text: string) => text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();

/** For the Home page and for messages to phones, where the whole design has no room. */
export function shortenNotice(notice: Notice): { title: string; text: string } {
  const news = withoutPictures([notice.lead, notice.big, notice.after].join(' '));
  const rest = [notice.greeting, notice.text].filter(Boolean).join(' ') || notice.quote || notice.request || notice.warning;
  const text = [notice.subtitle, news].filter(Boolean).join('\n') || shortenText(rest).text;
  return { title: plain(notice.title), text: plain(text) };
}

/** The titles that are missing. An important notice needs an English one only when something else is written in English. */
export function getMissingTitles(item: Values & { style?: unknown }): NoticeField[] {
  const needsEnglish = item.style !== IMPORTANT || hasMoreThanTitle(readVersion(item, 'En'));
  return [...(readVersion(item, 'Ur').title ? [] : ['titleUr' as const]), ...(needsEnglish && !readVersion(item, 'En').title ? ['titleEn' as const] : [])];
}
