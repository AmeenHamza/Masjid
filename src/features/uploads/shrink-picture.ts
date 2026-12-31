import { MAX_DIMENSION, MAX_UPLOAD_BYTES } from '@/features/uploads/limits';
import type { PictureType } from '@/features/uploads/picture-type';

/** Works on the page and in a worker, which has no document. */
type Canvas = OffscreenCanvas | HTMLCanvasElement;
type Context = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
export type DecodedPicture = { image: CanvasImageSource; width: number; height: number };

/** A photo of this size and with few enough pixels is not worth making again. */
const SMALL_ENOUGH = 1_000_000;
const KEEPABLE: PictureType[] = ['jpeg', 'png', 'webp'];

/**
 * A picture that fits into one upload: at most 1920 pixels long, upright,
 * and still transparent if it was. Returns the original when it is fine as it
 * is, and null when nothing makes it small enough.
 */
export async function shrinkPicture(original: Blob, type: PictureType, { image, width, height }: DecodedPicture): Promise<Blob | null> {
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  const first = draw(image, width * scale, height * scale);
  const isTransparent = type !== 'jpeg' && hasTransparency(first.context, first.canvas);

  const isFine = scale === 1 && KEEPABLE.includes(type) && original.size <= (isTransparent ? MAX_UPLOAD_BYTES : SMALL_ENOUGH);
  if (isFine) return original;

  for (const smaller of [1, 0.75, 0.5]) {
    const { canvas } = smaller === 1 ? first : draw(image, width * scale * smaller, height * scale * smaller);
    const attempts = isTransparent ? [['image/png', 1], ['image/webp', 0.9]] as const : [['image/jpeg', 0.86], ['image/jpeg', 0.76], ['image/jpeg', 0.6]] as const;
    for (const [mimeType, quality] of attempts) {
      const blob = await encode(canvas, mimeType, quality);
      // A browser that cannot write a type answers with PNG.
      if (blob?.type === mimeType && blob.size <= MAX_UPLOAD_BYTES) return blob;
    }
  }
  return null;
}

function draw(image: CanvasImageSource, width: number, height: number) {
  const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
  const canvas: Canvas = typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const context = canvas.getContext('2d') as Context | null;
  if (!context) throw new Error('No canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, w, h);
  return { canvas, context };
}

function hasTransparency(context: Context, { width, height }: Canvas) {
  const { data } = context.getImageData(0, 0, width, height);
  for (let index = 3; index < data.length; index += 4) if (data[index] < 255) return true;
  return false;
}

const encode = (canvas: Canvas, type: string, quality: number): Promise<Blob | null> =>
  'convertToBlob' in canvas ? canvas.convertToBlob({ type, quality }) : new Promise((resolve) => canvas.toBlob(resolve, type, quality));
