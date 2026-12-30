import { getVideoFrame } from '@/lib/picture-source';

export type Media = { address: string; kind: 'image' | 'video'; /** A still picture of a video. */ frame?: string };
type RecordValues = Record<string, unknown>;

/** Every name under which a record may hold the address of a picture or video. */
const MEDIA_NAMES = ['url', 'imageUrl', 'thumbnailUrl', 'logoUrl'];

export const isMediaName = (name: string) => MEDIA_NAMES.includes(name);

/** The picture or video in one field, or null when the field is empty. Only a gallery entry can be a video. */
export function getMedia(record: RecordValues, name: string): Media | null {
  const address = String(record[name] ?? '').trim();
  if (!address) return null;
  if (name !== 'url' || record.mediaType !== 'video') return { address, kind: 'image' };
  return { address, kind: 'video', frame: String(record.thumbnailUrl ?? '').trim() || getVideoFrame(address) || undefined };
}

/** What stands for the whole record in a list of different records. */
export function getRecordMedia(record: RecordValues): Media | null {
  return MEDIA_NAMES.map((name) => getMedia(record, name)).find(Boolean) ?? null;
}

export const getMediaTitle = (record: RecordValues) => String(record.title || record.caption || record.masjidName || '').trim();
