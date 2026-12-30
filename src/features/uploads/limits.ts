/**
 * Vercel refuses a request of more than 4.5 MB before our code runs, and the
 * form around the file needs a little of that. docs/pictures.md
 */
export const MAX_UPLOAD_BYTES = 4_000_000;
/** The longest side of a stored picture, in pixels. */
export const MAX_DIMENSION = 1920;

/** For messages: 23.4, and never less than was really there. */
export const toMegabytes = (bytes: number) => Math.ceil(bytes / 100_000) / 10;
