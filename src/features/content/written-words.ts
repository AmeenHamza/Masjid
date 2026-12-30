/** Also the joined letter forms that some programs store when text is copied from them. */
const ARABIC_LETTERS = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFC]/;

export const isUrdu = (text?: string | null) => ARABIC_LETTERS.test(text ?? '');

/** For words typed by the admin, which may be in either language: Urdu needs its own letters and line height. The browser finds the direction. */
export const writtenIn = (text?: string | null) => ({ lang: isUrdu(text) ? 'ur' : 'en', dir: 'auto' as const });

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
