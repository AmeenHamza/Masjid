import { getTranslations } from 'next-intl/server';
import { EmptyState } from '@/components/ui/feedback';
import { SampleNote } from '@/features/content/components/sample-note';
import { readTitle, writtenIn } from '@/features/content/written-words';
import { Picture } from '@/features/public-site/components/picture';
import type { PublicGalleryItem } from '@/features/public-site/server/public-data';
import type { Locale } from '@/i18n/config';

/** Fewer pictures than this keep their size instead of filling the width. */
const FULL_ROW = 3;

/** Pictures between inlay lines; on the Urdu page they stand in arches. */
export async function PictureGallery({ items, locale }: { items: PublicGalleryItem[]; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'unavailable' });
  if (!items.length) return <EmptyState>{t('noImages')}</EmptyState>;
  const isUrdu = locale === 'ur';

  return (
    <>
      <ul className={`grid ${items.length < FULL_ROW ? 'grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))]' : 'grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))]'} ${isUrdu ? 'gap-x-4 gap-y-6' : 'gap-x-[3px] gap-y-4'}`}>
        {items.map((item) => {
          const title = readTitle(item.title);
          const caption = readTitle(item.caption);
          const isVideo = item.mediaType === 'video';
          const frame = isUrdu ? `aspect-[4/5] ${isVideo ? '' : 'rounded-t-full'}` : 'aspect-[4/3]';
          return (
            <li key={item._id}>
              <figure>
                <div className={`relative overflow-hidden bg-sunken ${frame}`}>
                  {isVideo
                    ? <video src={item.url} poster={item.thumbnailUrl || undefined} controls playsInline preload="metadata" aria-label={title || undefined} className="h-full w-full object-cover" />
                    : <Picture src={item.url} alt={title || caption} sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 90vw" />}
                </div>
                {title || caption ? (
                  <figcaption className="py-3 rtl:text-center">
                    {title ? <span {...writtenIn(title)} className="block font-medium">{title}</span> : null}
                    {caption ? <span {...writtenIn(caption)} className="block text-sm text-soft">{caption}</span> : null}
                  </figcaption>
                ) : null}
              </figure>
            </li>
          );
        })}
      </ul>
      <SampleNote pictures={items.map((item) => item.url)} locale={locale} />
    </>
  );
}
