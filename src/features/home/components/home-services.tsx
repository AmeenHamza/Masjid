import { getTranslations } from 'next-intl/server';
import { Words } from '@/features/content/components/words';
import { ServiceDrawing } from '@/features/home/components/drawings';
import { HomeBand } from '@/features/home/components/home-band';
import { SampleText } from '@/features/home/components/sample-text';
import type { Band } from '@/features/home/plan-sections';
import { SERVICES } from '@/features/home-content/parts';
import { readText } from '@/features/home-content/read-text';
import type { ShownContent } from '@/features/home-content/server/public-content';
import type { Locale } from '@/i18n/config';

/** What the masjid offers, as drawings with words in two columns that do not start at the same height. */
export async function HomeServices({ band, content: { values, isSample }, locale }: { band: Band; content: ShownContent; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const services = SERVICES.map((service) => ({ service, text: readText(values, service, locale) })).filter(({ text }) => text);

  return (
    <HomeBand band={band}>
      <div className="lg:grid lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-x-16">
        <div className="mb-12">
          <h2 className="reveal text-title">{t('servicesHeading')}</h2>
          {isSample ? <SampleText locale={locale} /> : null}
        </div>
        <ul className="grid gap-x-14 gap-y-12 sm:grid-cols-2 sm:pb-12">
          {services.map(({ service, text }) => (
            <li key={service} className="max-sm:flex max-sm:gap-6 sm:even:translate-y-16">
              <span className="text-brand"><ServiceDrawing service={service} /></span>
              <div>
                <h3 className="text-heading sm:mt-4">{t(`services.${service}`)}</h3>
                <p className="mt-2 max-w-[36ch]"><Words>{text}</Words></p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </HomeBand>
  );
}
