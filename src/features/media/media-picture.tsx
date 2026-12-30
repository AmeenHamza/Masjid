'use client';

import { useState } from 'react';
import { getImageProps } from 'next/image';
import { cn } from '@/lib/utils';
import { getPictureLoader, isCloudinaryPicture } from '@/lib/picture-source';

type Props = { src: string; alt: string; sizes: string; className?: string; onBroken: () => void };

/** A small copy of a picture that fills its box. Give it `key={src}`: it remembers whether the address failed. */
export function MediaPicture({ src, alt, sizes, className, onBroken }: Props) {
  // Next.js refuses some kinds of files and servers that a browser can still show.
  const [isPlain, setIsPlain] = useState(false);
  const { props } = getImageProps({ src, alt, sizes, fill: true, unoptimized: isPlain, ...(isPlain ? {} : getPictureLoader(src)) });
  const handleError = () => (isPlain || isCloudinaryPicture(src) ? onBroken() : setIsPlain(true));
  // eslint-disable-next-line @next/next/no-img-element -- the attributes come from Next.js
  return <img {...props} alt={alt} onError={handleError} className={cn('h-full w-full', className)} />;
}
