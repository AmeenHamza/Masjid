import { getTranslations } from 'next-intl/server';
import { UrduWords } from '@/features/content/components/words';
import { NightCourtyard } from '@/features/home/components/night-courtyard';
import type { Place } from '@/features/prayer-times/sun';
import type { SiteIdentity } from '@/features/public-site/server/site-identity';
import type { Locale } from '@/i18n/config';

type Props = { locale: Locale; site: SiteIdentity; /** A link the admin copied from Google Maps. */ mapUrl: string; place: Place };

export const VISIT_ID = 'visit';

/** The end of the page: where the masjid is, under the night sky. No map is loaded; the button opens one. */
export async function HomeVisit({ locale, site, mapUrl, place }: Props) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const directions = mapUrl || `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`;
  const button = 'inline-flex min-h-[3.25rem] items-center px-6 font-medium';

  return (
    <section id={VISIT_ID} className="relative bg-night text-on-night">
      <div aria-hidden="true" className="carved-edge absolute inset-x-0 bottom-full text-night" />
      <div className="far-below relative">
        <div aria-hidden="true" className="night-stars absolute inset-x-0 top-0 h-24 md:start-[58%] md:h-full" />
        <svg aria-hidden="true" viewBox="0 0 60 60" className="absolute end-[--gutter] top-9 h-14 fill-gold md:top-20 md:h-28"><path d="M38 4A26 26 0 1 0 56 40A21 21 0 1 1 38 4Z" /></svg>
        <address className="gutter relative pb-16 pt-28 not-italic md:pb-24">
          <h2 className="reveal max-w-[16ch] text-title md:max-w-[20ch]">{t('visitHeading')}</h2>
          <p className="mt-7 text-subheading"><UrduWords>{site.name}</UrduWords></p>
          <p className="mt-1 text-lg"><UrduWords>{site.address}</UrduWords></p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={directions} target="_blank" rel="noreferrer" className={`${button} bg-on-night text-night`}>{t('directions')}<span className="sr-only"> ({t('opensMaps')})</span></a>
            {site.phone ? <a href={`tel:${site.phone.replace(/[^\d+]/g, '')}`} className={`${button} border border-on-night/70`}><PhoneLabel text={t('call', { phone: '|' })} phone={site.phone} /></a> : null}
          </div>
          {site.email ? <a href={`mailto:${site.email}`} className="mt-4 flex min-h-11 w-fit items-center break-all underline underline-offset-4"><bdi dir="ltr" lang="en">{site.email}</bdi></a> : null}
        </address>
        <NightCourtyard />
      </div>
    </section>
  );
}

function PhoneLabel({ text, phone }: { text: string; phone: string }) {
  const [before, after] = text.split('|');
  return <span>{before}<bdi dir="ltr" lang="en">{phone}</bdi>{after}</span>;
}
