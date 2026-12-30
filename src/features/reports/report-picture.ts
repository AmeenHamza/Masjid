import type { Media } from '@/features/media/record-media';
import { getSizedPicture } from '@/lib/picture-source';

export type ReportPicture = { data: string; width: number; height: number };

/** Printing must start soon after the button was pressed, or the browser blocks the new window. */
const LONGEST_WAIT = 4_000;

/** Pictures as JPEG inside the report itself. One that cannot be loaded is left out; the report is still made. */
export async function loadReportPictures(media: Media[]): Promise<ReportPicture[]> {
  const pictures = await Promise.all(media.map((item) => load(item).catch(() => null)));
  return pictures.filter((picture) => picture !== null);
}

async function load({ address, kind, frame }: Media): Promise<ReportPicture | null> {
  const src = kind === 'video' ? frame : address;
  if (!src) return null;
  const response = await fetch(getSizedPicture(src, 1080), { signal: AbortSignal.timeout(LONGEST_WAIT) });
  if (!response.ok) return null;
  const bitmap = await createImageBitmap(await response.blob());
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  // JPEG has no transparency: without this, the empty parts of a logo would be black.
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return { data: canvas.toDataURL('image/jpeg', 0.85), width: canvas.width, height: canvas.height };
}
