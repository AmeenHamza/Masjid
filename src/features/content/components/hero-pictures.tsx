import { getTranslations } from 'next-intl/server';
import { HeroSlider } from '@/features/content/components/hero-slider';
import { SampleNote } from '@/features/content/components/sample-note';
import { readTitle, writtenIn } from '@/features/content/written-words';
import { Picture } from '@/features/public-site/components/picture';
import type { Band } from '@/features/home/plan-sections';
import type { Locale } from '@/i18n/config';

export type Slide = { title: string; subtitle?: string; imageUrl: string; linkUrl?: string };

const MAX_SLIDES = 8;
/** Only ordinary web addresses: the address is typed in by hand. */
const safeLink = (url?: string) => (/^(https?:\/\/|\/(?![\/\\]))/i.test(url ?? '') ? url : undefined);

/** The Hero Slides of the admin panel, across the whole width. */
export async function HeroPictures({ band, slides, locale }: { band: Band; slides: Slide[]; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const shown = slides.slice(0, MAX_SLIDES);

  return (
    <section aria-label={t('pictures')} className={band.hasRoomBelow ? 'pb-36 md:pb-56' : 'pb-16'}>
      <HeroSlider
        texts={{ previous: t('previousPicture'), next: t('nextPicture') }}
        slides={shown.map((slide, index) => {
          const link = safeLink(slide.linkUrl);
          const title = readTitle(slide.title);
          return (
            <div key={index} className="relative h-full">
              <Picture src={slide.imageUrl} alt="" sizes="100vw" />
              {title || slide.subtitle ? (
                <div className="gutter absolute bottom-0 start-0 max-w-full bg-night/80 py-5 text-on-night">
                  {title ? <p {...writtenIn(title)} className="text-heading">{link ? <a href={link} className="underline underline-offset-4">{title}</a> : title}</p> : null}
                  {slide.subtitle ? <p {...writtenIn(slide.subtitle)} className="mt-1">{slide.subtitle}</p> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      />
      <div className="gutter"><SampleNote pictures={shown.map((slide) => slide.imageUrl)} locale={locale} /></div>
    </section>
  );
}
