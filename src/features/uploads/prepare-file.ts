import { MAX_UPLOAD_BYTES, toMegabytes } from '@/features/uploads/limits';
import { readPictureType, type PictureType } from '@/features/uploads/picture-type';
import type { ShrinkAnswer, ShrinkRequest } from '@/features/uploads/shrink.worker';
import { shrinkPicture } from '@/features/uploads/shrink-picture';

/** Names of messages below `media`. */
export type UploadProblem = 'needImage' | 'needVideo' | 'videoTooLarge' | 'animationTooLarge' | 'pictureTooLarge' | 'heic' | 'unreadable' | 'signedOut' | 'notAllowed' | 'offline' | 'failed';
export type Prepared = { file: Blob } | { problem: UploadProblem; size?: number };

const FIRST_BYTES = 1000;

/** Makes a file ready for the upload, or says why it cannot be uploaded. Nothing has been sent yet. */
export async function prepareFile(file: File, kind: 'image' | 'video'): Promise<Prepared> {
  const isTooLarge = file.size > MAX_UPLOAD_BYTES;
  const size = toMegabytes(file.size);
  if (kind === 'video') {
    if (!file.type.startsWith('video/')) return { problem: 'needVideo' };
    return isTooLarge ? { problem: 'videoTooLarge', size } : { file };
  }

  const type = readPictureType(new Uint8Array(await file.slice(0, FIRST_BYTES).arrayBuffer()));
  // Drawing one again would keep only its first picture.
  if (type === 'gif' || type === 'animated-webp') return isTooLarge ? { problem: 'animationTooLarge', size } : { file };
  if (type === 'svg') return isTooLarge ? { problem: 'pictureTooLarge', size } : { file };
  if (type === 'other' && !file.type.startsWith('image/')) return { problem: 'needImage' };

  try {
    const blob = await shrink(file, type);
    if (!blob) return { problem: 'pictureTooLarge', size };
    // A file whose type the browser did not know: the server asks for one.
    return { file: blob.type ? blob : new Blob([blob], { type: `image/${type}` }) };
  } catch {
    return { problem: type === 'heic' ? 'heic' : 'unreadable' };
  }
}

async function shrink(file: File, type: PictureType) {
  const answer = await shrinkInWorker({ file, type }).catch((): ShrinkAnswer => ({ failed: true }));
  return 'blob' in answer ? answer.blob : await shrinkOnPage(file, type);
}

function shrinkInWorker(request: ShrinkRequest): Promise<ShrinkAnswer> {
  return new Promise<ShrinkAnswer>((resolve, reject) => {
    const worker = new Worker(new URL('./shrink.worker.ts', import.meta.url));
    const finish = (settle: () => void) => { worker.terminate(); settle(); };
    worker.onmessage = ({ data }: MessageEvent<ShrinkAnswer>) => finish(() => resolve(data));
    worker.onerror = () => finish(() => reject(new Error('Worker failed')));
    worker.postMessage(request);
  });
}

/** For browsers without a canvas in workers. An <img> also reads types that a worker cannot, such as HEIC in Safari. */
async function shrinkOnPage(file: File, type: PictureType) {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    return await shrinkPicture(file, type, { image, width: image.naturalWidth, height: image.naturalHeight });
  } finally {
    URL.revokeObjectURL(address);
  }
}
