import { getImageProps } from 'next/image';
import { getPictureLoader } from '@/lib/picture-source';

type Props = { src: string; alt: string; sizes: string; className?: string; isPriority?: boolean };

/** A picture that fills its box, whose size the parent must fix so nothing jumps while it loads. */
export function Picture({ src, alt, sizes, className = '', isPriority = false }: Props) {
  const { props } = getImageProps({ src, alt, sizes, fill: true, priority: isPriority, ...getPictureLoader(src) });
  // eslint-disable-next-line @next/next/no-img-element -- the attributes come from Next.js
  return <img {...props} alt={alt} fetchPriority={isPriority ? 'high' : undefined} loading={isPriority ? 'eager' : 'lazy'} className={`h-full w-full object-cover ${className}`} />;
}
