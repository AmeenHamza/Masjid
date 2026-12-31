import 'server-only';
import { MAX_DIMENSION, MAX_UPLOAD_BYTES } from '@/features/uploads/limits';

/** What a stored photo should weigh. */
const TARGET_BYTES = 300 * 1024;
const NOT_WORTH_IT = 100 * 1024;

type Picture = { buffer: Buffer; contentType: string };

/**
 * The second check after the browser's own work, and the only one for files
 * that do not come from our form. Animated pictures stay untouched, because
 * making them again would stop them, and transparent ones stay transparent.
 */
export async function compressPicture(buffer: Buffer, contentType: string): Promise<Picture> {
  const sharp = (await import('sharp')).default;
  const { pages = 1, format, orientation = 1, width = 0, height = 0, hasAlpha } = await sharp(buffer, { animated: true }).metadata();
  if (pages > 1) return { buffer, contentType };

  const resized = sharp(buffer).rotate().resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: 'inside', withoutEnlargement: true });

  if (hasAlpha && !(await sharp(buffer).stats()).isOpaque) {
    const isFine = (format === 'png' || format === 'webp') && orientation === 1 && Math.max(width, height) <= MAX_DIMENSION && buffer.length <= MAX_UPLOAD_BYTES;
    if (isFine) return { buffer, contentType };
    const png = await resized.clone().png({ compressionLevel: 9 }).toBuffer();
    return png.length <= MAX_UPLOAD_BYTES ? { buffer: png, contentType: 'image/png' } : { buffer: await resized.clone().webp({ quality: 85 }).toBuffer(), contentType: 'image/webp' };
  }

  let quality = 80;
  let output = await resized.clone().jpeg({ quality, mozjpeg: true }).toBuffer();
  while (output.length > TARGET_BYTES && quality > 35) {
    quality -= 10;
    output = await resized.clone().jpeg({ quality, mozjpeg: true }).toBuffer();
  }
  // A picture that lies on its side is always made again: only then is it stored upright.
  if (orientation === 1 && buffer.length < NOT_WORTH_IT && buffer.length < output.length) return { buffer, contentType };
  return { buffer: output, contentType: 'image/jpeg' };
}
