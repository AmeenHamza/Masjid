import type { PictureType } from '@/features/uploads/picture-type';
import { shrinkPicture } from '@/features/uploads/shrink-picture';

export type ShrinkRequest = { file: Blob; type: PictureType };
/** `blob` is null when the picture stays too large; `failed` when this browser cannot do it here. */
export type ShrinkAnswer = { blob: Blob | null } | { failed: true };

/** Away from the page, so that it can still be used while a big photo is made smaller. */
self.onmessage = async ({ data: { file, type } }: MessageEvent<ShrinkRequest>) => {
  let answer: ShrinkAnswer;
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    answer = { blob: await shrinkPicture(file, type, { image, width: image.width, height: image.height }) };
  } catch {
    answer = { failed: true };
  }
  self.postMessage(answer);
};
