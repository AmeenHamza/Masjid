const ARABIC_LETTERS = /[\u0600-\u06FF]/;

/** For words typed by the admin, which may be in either language: Urdu needs its own letters, direction and line height. */
export const writtenIn = (text?: string | null) => (ARABIC_LETTERS.test(text ?? '') ? { lang: 'ur', dir: 'rtl' as const } : { lang: 'en', dir: 'ltr' as const });

/** Titles that say nothing, such as "." or "-", are typed only because the form asks for one. */
export const readTitle = (title?: string) => (title && /[\p{L}\p{N}]/u.test(title) ? title : '');

/** Example pictures exist only on the preview site, see sample-images/README.md. */
export const isSamplePicture = (address?: string) => Boolean(address?.startsWith('/sample/'));
