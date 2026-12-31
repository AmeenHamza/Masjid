import { NextResponse } from 'next/server';
import { can, type Section } from '@/features/auth/permissions';
import { requireSession } from '@/features/auth/server/authorize';
import { MAX_UPLOAD_BYTES, toMegabytes } from '@/features/uploads/limits';
import { compressPicture } from '@/features/uploads/server/compress-picture';
import { RequestError } from '@/server/request-error';

export const runtime = 'nodejs';

/** The sections with a picture or video field. */
const UPLOAD_SECTIONS: Section[] = ['projects', 'gallery', 'hero-slides', 'settings', 'home-content'];

type CloudinaryUploadResult = {
  secure_url: string;
  public_id: string;
};

function getCloudinaryEnv() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const folder = process.env.CLOUDINARY_FOLDER || 'masjid';

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  return { cloudName, apiKey, apiSecret, folder };
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    if (!UPLOAD_SECTIONS.some((section) => can(session, section, 'add') || can(session, section, 'edit'))) {
      throw new RequestError('You do not have permission to do this.', 403);
    }

    const formData = await request.formData();
    const mediaType = String(formData.get('mediaType') ?? 'image');
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, message: 'File is required' }, { status: 400 });
    }

    // Vercel refuses such a request before it gets here; other hosts may not.
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ ok: false, message: `The file must be ${toMegabytes(MAX_UPLOAD_BYTES)} MB or less` }, { status: 413 });
    }

    if (mediaType === 'image') {
      if (!file.type.startsWith('image/')) {
        return NextResponse.json({ ok: false, message: 'Only image uploads are supported as image type' }, { status: 400 });
      }
    } else if (mediaType === 'video') {
      if (!file.type.startsWith('video/')) {
        return NextResponse.json({ ok: false, message: 'Only video uploads are supported as video type' }, { status: 400 });
      }
    } else {
      return NextResponse.json({ ok: false, message: 'Unsupported mediaType' }, { status: 400 });
    }

    const env = getCloudinaryEnv();
    if (!env) {
      return NextResponse.json({ ok: false, message: 'Cloudinary is not configured' }, { status: 500 });
    }

    const { v2: cloudinary } = await import('cloudinary');

    cloudinary.config({
      cloud_name: env.cloudName,
      api_key: env.apiKey,
      api_secret: env.apiSecret,
      secure: true
    });

    let fileBuffer: Buffer<ArrayBufferLike> = Buffer.from(await file.arrayBuffer());

    if (mediaType === 'image') {
      try {
        const compressed = await compressPicture(fileBuffer, file.type);
        fileBuffer = compressed.buffer;
      } catch {
        // If compression fails for any reason (corrupt file, unsupported
        // format, etc.) fall back to uploading the original untouched.
      }
    }

    const result = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          folder: env.folder,
          resource_type: mediaType === 'video' ? 'video' : 'image',
          overwrite: false,
          unique_filename: true,
          // Videos aren't practical to re-encode in a serverless function
          // without an ffmpeg binary, so compression happens on Cloudinary's
          // side via eager quality/bitrate transforms at upload time.
          ...(mediaType === 'video'
            ? {
                eager: [{ quality: 'auto:good', fetch_format: 'auto' }],
                eager_async: false
              }
            : {})
        },
        (error, uploadResult) => {
          if (error) {
            reject(error);
            return;
          }

          if (!uploadResult?.secure_url || !uploadResult.public_id) {
            reject(new Error('Cloudinary did not return a valid upload response'));
            return;
          }

          const eagerUrl = uploadResult.eager?.[0]?.secure_url;
          resolve({ secure_url: eagerUrl || uploadResult.secure_url, public_id: uploadResult.public_id });
        }
      );

      upload.end(fileBuffer);
    });

    return NextResponse.json({
      ok: true,
      url: result.secure_url,
      publicId: result.public_id,
      mediaType: mediaType
    });
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ ok: false, message: error.message }, { status: error.status });
    console.error('[upload]', (error as { message?: string } | null)?.message);
    return NextResponse.json({ ok: false, message: 'Upload failed' }, { status: 500 });
  }
}
