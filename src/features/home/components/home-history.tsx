import { getTranslations } from 'next-intl/server';
import { Words } from '@/features/content/components/words';
import { SampleNote } from '@/features/content/components/sample-note';
import { HomeBand } from '@/features/home/components/home-band';
import { SampleText } from '@/features/home/components/sample-text';
import type { Band } from '@/features/home/plan-sections';
import { EVENTS } from '@/features/home-content/parts';
import { readText, readValue } from '@/features/home-content/read-text';
import type { ShownContent } from '@/features/home-content/server/public-content';
import { Picture } from '@/features/public-site/components/picture';
import type { Locale } from '@/i18n/config';

/** A short history beside the foundation stone, and below it the years on one line. */
export async function HomeHistory({ band, content: { values, isSample }, locale }: { band: Band; content: ShownContent; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const text = readText(values, 'text', locale);
  const picture = readValue(values, 'imageUrl');
  const events = EVENTS.map((number) => ({ year: readValue(values, `event${number}Year`), text: readText(values, `event${number}`, locale) })).filter((event) => event.text);

  return (
    <HomeBand band={band} isOverlapping>
      <div className={`grid gap-x-20 gap-y-10 ${picture ? 'md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]' : ''}`}>
        {picture ? <div className="open-arch relative -mt-28 ms-auto aspect-[4/3] w-[88%] self-start bg-sunken md:col-start-2 md:-mt-44 md:w-full"><Picture src={picture} alt="" sizes="(min-width: 768px) 42vw, 88vw" /></div> : null}
        <div className={picture ? 'md:col-start-1 md:row-start-1 md:max-lg:row-span-2' : ''}>
          <h2 className="reveal text-title">{t('historyHeading')}</h2>
          <p className="mt-5 max-w-prose whitespace-pre-line text-lg"><Words>{text}</Words></p>
          {isSample ? <SampleText locale={locale} kind="sampleTextAndPicture" /> : <SampleNote pictures={[picture]} locale={locale} />}
        </div>
        {events.length ? (
          <div className={`relative mt-4 lg:col-span-full lg:mt-10 ${picture ? 'md:max-lg:col-start-2' : ''}`}>
            <h3 className="sr-only">{t('timeline')}</h3>
            <div aria-hidden="true" className="absolute bg-line-strong max-lg:inset-y-0 max-lg:start-[5px] max-lg:w-[3px] lg:inset-x-0 lg:top-[5px] lg:h-[3px]" />
            <ol className="grid gap-x-8 gap-y-8 lg:auto-cols-fr lg:grid-flow-col">
              {events.map((event, index) => (
                <li key={index} className="relative max-lg:ps-10 lg:pt-9">
                  <span aria-hidden="true" className="absolute start-0 top-2 h-[13px] w-[13px] rotate-45 bg-brand lg:top-0" />
                  {event.year ? <p className="text-heading font-light"><Words>{event.year}</Words></p> : null}
                  <p className="mt-1 max-w-[34ch]"><Words>{event.text}</Words></p>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </HomeBand>
  );
}
