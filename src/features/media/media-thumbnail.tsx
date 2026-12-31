'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Film, ImageOff, Play } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { UrduWords } from '@/features/content/components/words';
import { MediaLarge } from '@/features/media/media-large';
import { MediaPicture } from '@/features/media/media-picture';
import type { Media } from '@/features/media/record-media';

/** Always the same size and place in its line, whatever is or is not in it, so the rows of a list never jump. */
const BOX = 'relative grid [contain:layout] h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-control border border-line bg-sunken text-soft';

/** A small picture in a list. Pressing it shows it large, or plays the video. */
export function MediaThumbnail({ media, title }: { media: Media | null; title: string }) {
  const t = useTranslations('media');
  const common = useTranslations('common');
  const [isOpen, setIsOpen] = useState(false);
  if (!media) return <span className={BOX}><span className="text-sm">{t('none')}</span></span>;

  const name = title || t('untitled');
  return (
    <>
      <button type="button" aria-label={t(media.kind === 'video' ? 'openVideo' : 'openPicture', { title: name })} onClick={() => setIsOpen(true)} className={`${BOX} hover:border-brand`}>
        <Small key={media.address} media={media} />
      </button>
      {isOpen ? (
        <Dialog wide title={<UrduWords>{name}</UrduWords>} closeLabel={common('close')} onClose={() => setIsOpen(false)}>
          <MediaLarge media={media} title={title} />
        </Dialog>
      ) : null}
    </>
  );
}

function Small({ media: { address, kind, frame } }: { media: Media }) {
  const [isBroken, setIsBroken] = useState(false);
  const src = kind === 'video' ? frame : address;
  const picture = src && !isBroken ? <MediaPicture src={src} alt="" sizes="80px" className="object-cover" onBroken={() => setIsBroken(true)} /> : null;
  if (kind === 'image') return picture ?? <ImageOff aria-hidden="true" className="h-5 w-5" />;
  if (!picture) return <Film aria-hidden="true" className="h-6 w-6" />;
  return <>{picture}<span className="relative grid h-7 w-7 place-items-center rounded-full bg-surface text-ink"><Play aria-hidden="true" className="h-4 w-4 fill-current" /></span></>;
}
