export type PictureType = 'jpeg' | 'png' | 'gif' | 'webp' | 'animated-webp' | 'heic' | 'svg' | 'other';

const HEIC_BRANDS = /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/;

/** Read from the first bytes: browsers often do not know the type of an iPhone photo, and names can be wrong. */
export function readPictureType(bytes: Uint8Array): PictureType {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
  if (text(1, 4) === 'PNG') return 'png';
  if (text(0, 4) === 'GIF8') return 'gif';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return text(12, 16) === 'VP8X' && (bytes[20] & 2) !== 0 ? 'animated-webp' : 'webp';
  if (text(4, 8) === 'ftyp' && HEIC_BRANDS.test(text(8, 12))) return 'heic';
  if (/<svg[\s>]/i.test(text(0, 1000))) return 'svg';
  return 'other';
}
