/** Also the joined letter forms that some programs store when text is copied from them. */
const ARABIC_LETTERS = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFC]/;

export const isUrdu = (text?: string | null) => ARABIC_LETTERS.test(text ?? '');

/** For words typed by the admin, which may be in either language: Urdu needs its own letters and line height. The browser finds the direction. */
export const writtenIn = (text?: string | null) => ({ lang: isUrdu(text) ? 'ur' : 'en', dir: 'auto' as const });

const count = (text: string, letters: RegExp) => text.match(new RegExp(letters.source, 'gu'))?.length ?? 0;

/**
 * The letters and the direction of a text by what most of it is written in,
 * whatever the language of the page. So a mark or a picture at its beginning
 * or end stands on the right side. Undefined for a text without letters.
 */
export function readScript(text?: string | null): { lang: 'ur' | 'en'; dir: 'rtl' | 'ltr' } | undefined {
  const [arabic, latin] = [count(text ?? '', ARABIC_LETTERS), count(text ?? '', /[A-Za-z\u00C0-\u024F]/)];
  if (!arabic && !latin) return undefined;
  return { lang: arabic ? 'ur' : 'en', dir: arabic >= latin ? 'rtl' : 'ltr' };
}

/** Titles that say nothing, such as "." or "-", are typed only because the form asks for one. */
export const readTitle = (title?: string) => (title && /[\p{L}\p{N}]/u.test(title) ? title : '');

/** The beginning of a long text without its line breaks, cut between two words. */
export function shortenText(text: string | null | undefined, length = 200) {
  const words = (text ?? '').replace(/\s+/g, ' ').trim();
  if (words.length <= length) return { text: words, isShortened: false };
  const start = words.slice(0, length + 1);
  const end = start.lastIndexOf(' ');
  return { text: `${start.slice(0, end > length / 2 ? end : length).replace(/[\s,.:;،۔؛-]+$/u, '')}…`, isShortened: true };
}

/** Example pictures exist only on the preview site, see sample-images/README.md. */
export const isSamplePicture = (address?: string) => Boolean(address?.startsWith('/sample/'));
