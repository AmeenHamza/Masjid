'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ImageOff } from 'lucide-react';
import { MediaPicture } from '@/features/media/media-picture';
import type { Media } from '@/features/media/record-media';
import { cn } from '@/lib/utils';
import { getSizedPicture } from '@/lib/picture-source';

type Props = { media: Media; title: string; className?: string };

/** The whole picture, or a player for a video. The box has its size before anything is loaded. */
export function MediaLarge({ media, title, className }: Props) {
  // Starts again with another address, for example after an upload.
  return <LargeBox key={media.address} media={media} title={title} className={className} />;
}

function LargeBox({ media: { address, kind, frame }, title, className }: Props) {
  const t = useTranslations('media');
  const [isBroken, setIsBroken] = useState(false);
  const name = t(kind === 'video' ? 'videoOf' : 'pictureOf', { title: title || t('untitled') });
  const poster = frame && getSizedPicture(frame, 1080);

  return (
    <div className={cn('relative h-[min(56vh,30rem)] w-full overflow-hidden rounded-control bg-sunken', className)}>
      {isBroken ? (
        <div role="img" aria-label={t(kind === 'video' ? 'brokenVideo' : 'brokenPicture')} className="grid h-full place-content-center justify-items-center gap-3 p-4 text-center text-sm text-soft">
          <ImageOff aria-hidden="true" className="h-8 w-8" />
          {t(kind === 'video' ? 'brokenVideo' : 'brokenPicture')}
        </div>
      ) : kind === 'video' ? (
        <video src={address} poster={poster} aria-label={name} controls playsInline preload="metadata" onError={() => setIsBroken(true)} className="h-full w-full object-contain" />
      ) : <MediaPicture src={address} alt={name} sizes="(min-width: 640px) 45rem, 100vw" className="object-contain" onBroken={() => setIsBroken(true)} />}
    </div>
  );
}
