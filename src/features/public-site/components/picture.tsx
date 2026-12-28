import { getImageProps } from 'next/image';

type Props = { src: string; alt: string; sizes: string; className?: string; isPriority?: boolean };

/** Cloudinary makes the right size and format itself; every other picture goes through Next.js. */
const cloudinaryLoader = ({ src, width }: { src: string; width: number }) =>
  src.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`);

/** A picture that fills its box, whose size the parent must fix so nothing jumps while it loads. */
export function Picture({ src, alt, sizes, className = '', isPriority = false }: Props) {
  const isCloudinary = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(src);
  const { props } = getImageProps({ src, alt, sizes, fill: true, priority: isPriority, ...(isCloudinary ? { loader: cloudinaryLoader } : {}) });
  // eslint-disable-next-line @next/next/no-img-element -- the attributes come from Next.js
  return <img {...props} alt={alt} fetchPriority={isPriority ? 'high' : undefined} loading={isPriority ? 'eager' : 'lazy'} className={`h-full w-full object-cover ${className}`} />;
}
