import { getTranslations } from 'next-intl/server';
import { Words } from '@/features/content/components/words';
import { SampleNote } from '@/features/content/components/sample-note';
import { readTitle } from '@/features/content/written-words';
import { HomeBand } from '@/features/home/components/home-band';
import { HomeHeading } from '@/features/home/components/home-heading';
import type { Band } from '@/features/home/plan-sections';
import { Picture } from '@/features/public-site/components/picture';
import { UnavailableNotice } from '@/features/public-site/components/unavailable';
import type { PublicGalleryItem } from '@/features/public-site/server/public-data';
import type { Locale } from '@/i18n/config';

const TALL = { frame: 'aspect-[3/4]', isArch: true, sizes: '(min-width: 1024px) 24vw, 45vw' };
const WIDE = { frame: 'aspect-[16/10]', isArch: false, sizes: '(min-width: 1024px) 50vw, 90vw' };

/** An arch, a wide picture, an arch that stands lower, and a last wide one below them. */
const PLACES = [
  { ...TALL, place: 'lg:col-span-3' },
  { ...WIDE, place: 'max-lg:col-span-2 max-lg:row-start-2 lg:col-span-6 lg:mt-24' },
  { ...TALL, place: 'mt-12 lg:col-span-3 lg:mt-52' },
  { ...WIDE, place: 'max-lg:col-span-2 lg:col-span-6 lg:col-start-2 lg:-mt-16' }
];

export async function HomeGallery({ band, items, locale }: { band: Band; items: PublicGalleryItem[] | null; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const shown = (items ?? []).slice(0, PLACES.length);

  return (
    <HomeBand band={band}>
      <HomeHeading title={t('galleryHeading')} href="/gallery" more={t('allPictures')} />
      {items ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-12 lg:gap-x-8">
          {shown.map((item, index) => <GalleryPicture key={item._id} item={item} layout={shown.length === 1 ? { ...WIDE, place: 'col-span-2 lg:col-span-8' } : PLACES[index]} />)}
        </ul>
      ) : <UnavailableNotice locale={locale} />}
      <SampleNote pictures={shown.map((item) => item.url)} locale={locale} />
    </HomeBand>
  );
}

function GalleryPicture({ item, layout }: { item: PublicGalleryItem; layout: (typeof PLACES)[number] }) {
  const title = readTitle(item.title);
  const isVideo = item.mediaType === 'video';
  return (
    <li className={layout.place}>
      <figure>
        <div className={`relative overflow-hidden bg-sunken ${layout.frame} ${layout.isArch && !isVideo ? 'foil-arch' : ''}`}>
          {isVideo
            ? <video src={item.url} poster={item.thumbnailUrl || undefined} controls playsInline preload="none" aria-label={title || undefined} className="h-full w-full object-cover" />
            : <Picture src={item.url} alt={title ? '' : readTitle(item.caption)} sizes={layout.sizes} />}
        </div>
        {title ? <figcaption className="pt-3 text-sm"><Words>{title}</Words></figcaption> : null}
      </figure>
    </li>
  );
}
