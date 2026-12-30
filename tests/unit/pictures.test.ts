import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { toCsvCell } from '@/features/admin/csv';
import { getResourceConfig } from '@/features/admin/resource-config';
import { getMedia, getRecordMedia } from '@/features/media/record-media';
import { toReportColumns } from '@/features/reports/records-report';
import { MAX_UPLOAD_BYTES } from '@/features/uploads/limits';
import { readPictureType } from '@/features/uploads/picture-type';
import { prepareFile } from '@/features/uploads/prepare-file';
import { readUploadAnswer } from '@/features/uploads/send-file';
import { compressPicture } from '@/features/uploads/server/compress-picture';
import { cloudinaryLoader, getSizedPicture, getVideoFrame } from '@/lib/picture-source';

const CLOUD = 'https://res.cloudinary.com/demo';
const RED = { r: 200, g: 20, b: 20 };
const plain = (width: number, height: number, background: object = RED) => sharp({ create: { width, height, channels: 'alpha' in background ? 4 : 3, background: background as typeof RED } });
/** Two frames of 40 by 40. */
const animated = (format: 'gif' | 'webp') => sharp(Buffer.concat([Buffer.alloc(40 * 40 * 3, 10), Buffer.alloc(40 * 40 * 3, 240)]), { raw: { width: 40, height: 80, channels: 3, pageHeight: 40 } as never })[format]({ delay: [100, 100], loop: 0 }).toBuffer();
const noise = (width: number, height: number, channels: 3 | 4) => sharp(Buffer.from(Array.from({ length: width * height * channels }, () => Math.random() * 256)), { raw: { width, height, channels } });

describe('small copies of pictures', () => {
  it('come from Cloudinary where the picture is there, and from Next.js for all others', () => {
    expect(cloudinaryLoader({ src: `${CLOUD}/image/upload/v1/masjid/a.png`, width: 96 })).toBe(`${CLOUD}/image/upload/f_auto,q_auto,c_limit,w_96/v1/masjid/a.png`);
    expect(getSizedPicture('https://example.test/a b.jpg', 640)).toBe('/_next/image?url=https%3A%2F%2Fexample.test%2Fa%20b.jpg&w=640&q=75');
  });
  it('of a video are one still picture', () => {
    expect(getVideoFrame(`${CLOUD}/video/upload/v1/masjid/a.mp4`)).toBe(`${CLOUD}/video/upload/v1/masjid/a.jpg`);
    expect(getVideoFrame(`${CLOUD}/video/upload/f_auto,q_auto:good/v17/masjid/a.mp4?x=1`)).toBe(`${CLOUD}/video/upload/v17/masjid/a.jpg`);
    expect(getVideoFrame(`${CLOUD}/video/upload/masjid/a.webm`)).toBe(`${CLOUD}/video/upload/masjid/a.jpg`);
    expect(getSizedPicture(getVideoFrame(`${CLOUD}/video/upload/v1/a.mp4`)!, 640)).toBe(`${CLOUD}/video/upload/f_auto,q_auto,c_limit,w_640/v1/a.jpg`);
    expect(getVideoFrame('https://example.test/a.mp4')).toBeNull();
  });
});

describe('the picture of a record', () => {
  it('is found in every section', () => {
    expect(getRecordMedia({ title: 'A', imageUrl: '/a.jpg' })).toEqual({ address: '/a.jpg', kind: 'image' });
    expect(getMedia({ mediaType: 'video', url: 'https://example.test/a.mp4' }, 'url')).toEqual({ address: 'https://example.test/a.mp4', kind: 'video', frame: undefined });
    expect(getMedia({ mediaType: 'video', url: 'https://example.test/a.mp4', thumbnailUrl: '/still.jpg' }, 'url')?.frame).toBe('/still.jpg');
    expect(getRecordMedia({ title: 'A', imageUrl: '' })).toBeNull();
    expect(getRecordMedia({ title: 'A', amount: 5 })).toBeNull();
  });
  it('leaves its address out of reports, and keeps it in the exported file', () => {
    expect(toReportColumns(getResourceConfig('gallery')!.fields).map(({ key }) => key)).toEqual(['title', 'mediaType', 'caption', 'order']);
    expect(toCsvCell(`${CLOUD}/image/upload/f_auto,q_auto/a.jpg`)).toBe(`"${CLOUD}/image/upload/f_auto,q_auto/a.jpg"`);
  });
});

describe('before the upload', () => {
  const file = (bytes: BlobPart, type: string, size?: number) => {
    const made = new File([bytes], 'file', { type });
    return size ? Object.defineProperty(made, 'size', { value: size }) : made;
  };
  it('knows a picture by its content', async () => {
    const types = await Promise.all([plain(4, 4).jpeg(), plain(4, 4).png(), plain(4, 4).webp(), plain(4, 4).avif()].map(async (picture) => readPictureType(await picture.toBuffer())));
    expect(types).toEqual(['jpeg', 'png', 'webp', 'other']);
    expect(readPictureType(await animated('gif'))).toBe('gif');
    expect(readPictureType(await animated('webp'))).toBe('animated-webp');
    expect(readPictureType(Buffer.from('\0\0\0\x18ftypheic\0\0\0\0'))).toBe('heic');
    expect(readPictureType(Buffer.from('<?xml version="1.0"?><svg xmlns="x">'))).toBe('svg');
  });
  it('refuses a video or moving picture that is too large, and says how large it is', async () => {
    expect(await prepareFile(file('x', 'video/mp4', 23_400_000), 'video')).toEqual({ problem: 'videoTooLarge', size: 23.4 });
    expect(await prepareFile(file('x', 'video/mp4', MAX_UPLOAD_BYTES + 1), 'video')).toEqual({ problem: 'videoTooLarge', size: 4.1 });
    expect(await prepareFile(file('GIF89a', 'image/gif', 9_000_000), 'image')).toEqual({ problem: 'animationTooLarge', size: 9 });
    expect(await prepareFile(file('text', 'text/plain'), 'image')).toEqual({ problem: 'needImage' });
    expect(await prepareFile(file('x', 'image/png'), 'video')).toEqual({ problem: 'needVideo' });
  });
  it('leaves a small moving picture as it is', async () => {
    const gif = file(new Uint8Array(await animated('gif')), 'image/gif');
    expect(await prepareFile(gif, 'image')).toEqual({ file: gif });
  });
  it('turns every refusal into one of our own messages', () => {
    expect(readUploadAnswer(200, '{"ok":true,"url":"https://a"}', 'image')).toEqual({ url: 'https://a' });
    expect(readUploadAnswer(413, 'FUNCTION_PAYLOAD_TOO_LARGE', 'image')).toEqual({ problem: 'pictureTooLarge' });
    expect(readUploadAnswer(413, 'Request Entity Too Large', 'video')).toEqual({ problem: 'videoTooLarge' });
    expect(readUploadAnswer(401, '{}', 'image')).toEqual({ problem: 'signedOut' });
    expect(readUploadAnswer(403, '{}', 'image')).toEqual({ problem: 'notAllowed' });
    expect(readUploadAnswer(0, '', 'image')).toEqual({ problem: 'offline' });
    for (const [status, body] of [[500, '{"message":"api_secret mismatch"}'], [200, '<html>'], [504, '']] as const) expect(readUploadAnswer(status, body, 'image')).toEqual({ problem: 'failed' });
  });
});

describe('the check on the server', () => {
  const look = async (buffer: Buffer) => {
    const { format, width, height, hasAlpha, pages = 1, orientation } = await sharp(buffer, { animated: true }).metadata();
    return { format, width, height, hasAlpha, pages, orientation };
  };
  it('stores a photo that lies on its side upright and at most 1920 pixels long', async () => {
    const photo = await plain(3000, 2000).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    expect(await look((await compressPicture(photo, 'image/jpeg')).buffer)).toMatchObject({ format: 'jpeg', width: 1280, height: 1920, orientation: undefined });
    const small = await plain(30, 20).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    expect(await look((await compressPicture(small, 'image/jpeg')).buffer)).toMatchObject({ width: 20, height: 30, orientation: undefined });
  });
  it('keeps a transparent logo as it is, and a very large one transparent', async () => {
    const clear = { ...RED, alpha: 0 };
    const logo = await plain(400, 400, clear).png().toBuffer();
    expect((await compressPicture(logo, 'image/png')).buffer).toBe(logo);
    const large = await compressPicture(await plain(2500, 1000, clear).png().toBuffer(), 'image/png');
    expect(large.contentType).toBe('image/png');
    expect(await look(large.buffer)).toMatchObject({ format: 'png', width: 1920, height: 768, hasAlpha: true });
  });
  it('still makes a JPEG of a photo that was saved as PNG', async () => {
    expect((await compressPicture(await noise(500, 500, 3).png().toBuffer(), 'image/png')).contentType).toBe('image/jpeg');
  });
  it.each(['gif', 'webp'] as const)('keeps a moving %s moving', async (format) => {
    const moving = await animated(format);
    const result = await compressPicture(moving, `image/${format}`);
    expect(result.buffer).toBe(moving);
    expect((await look(result.buffer)).pages).toBe(2);
  });
});
