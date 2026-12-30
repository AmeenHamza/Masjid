const CLOUDINARY_PICTURE = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//;
const CLOUDINARY_VIDEO = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(.+)$/;

export const isCloudinaryPicture = (src: string) => CLOUDINARY_PICTURE.test(src);

/** Cloudinary makes the right size and format itself; every other picture goes through Next.js. */
export const cloudinaryLoader = ({ src, width }: { src: string; width: number }) =>
  src.replace(/\/(image|video)\/upload\//, `/$1/upload/f_auto,q_auto,c_limit,w_${width}/`);

/** For getImageProps: how a picture of any address becomes small. */
export const getPictureLoader = (src: string) => (isCloudinaryPicture(src) || isVideoFrame(src) ? { loader: cloudinaryLoader } : {});

/** One size of a picture, for reports. `width` must be one that Next.js offers. */
export const getSizedPicture = (src: string, width: 640 | 828 | 1080) =>
  isCloudinaryPicture(src) || isVideoFrame(src) ? cloudinaryLoader({ src, width }) : `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;

/** A still picture that Cloudinary takes from a video, or null for videos stored elsewhere. */
export function getVideoFrame(address: string): string | null {
  const match = CLOUDINARY_VIDEO.exec(address.replace(/[?#].*$/, ''));
  // What stands before the version, such as "q_auto:good", is for the film and not for one picture of it.
  return match ? `${match[1]}${match[2].replace(/^.*?\/(?=v\d+\/)/, '').replace(/\.\w+$/, '')}.jpg` : null;
}

function isVideoFrame(src: string) {
  return src.endsWith('.jpg') && CLOUDINARY_VIDEO.test(src);
}
