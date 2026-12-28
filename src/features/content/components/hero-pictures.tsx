import { getTranslations } from 'next-intl/server';
import { HeroSlider } from '@/features/content/components/hero-slider';
import { Picture } from '@/features/public-site/components/picture';
import type { Locale } from '@/i18n/config';

export type Slide = { title: string; subtitle?: string; imageUrl: string; linkUrl?: string };

const MAX_SLIDES = 8;
/** Only ordinary web addresses: the address is typed in by hand. */
const safeLink = (url?: string) => (/^(https?:\/\/|\/(?![\/\\]))/i.test(url ?? '') ? url : undefined);

export async function HeroPictures({ slides, emptyLabel, locale }: { slides: Slide[]; emptyLabel: string; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  if (!slides.length) return <p className="grid h-[280px] place-items-center rounded-2xl border border-slate-200 p-6 text-center font-bold text-slate-600 dark:border-white/10 dark:text-slate-300">{emptyLabel}</p>;

  return (
    <HeroSlider
      texts={{ previous: t('previousPicture'), next: t('nextPicture') }}
      slides={slides.slice(0, MAX_SLIDES).map((slide, index) => {
        const link = safeLink(slide.linkUrl);
        return (
          <div key={index} className="relative h-full">
            <Picture src={slide.imageUrl} alt="" sizes="(min-width: 1024px) 65vw, 100vw" isPriority={index === 0} />
            <div className="absolute inset-x-0 bottom-0 bg-black/70 p-4 text-white sm:p-6">
              <p className="text-xl font-black sm:text-3xl">{link ? <a href={link} className="underline">{slide.title}</a> : slide.title}</p>
              {slide.subtitle ? <p className="mt-1 text-sm sm:text-base">{slide.subtitle}</p> : null}
            </div>
          </div>
        );
      })}
    />
  );
}
