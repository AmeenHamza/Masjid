import { getTranslations } from 'next-intl/server';
import { Words } from '@/features/content/components/words';
import { buttonStyle } from '@/components/ui/button-style';
import { SampleNote } from '@/features/content/components/sample-note';
import { ArchLine, LatticeArch } from '@/features/home/components/drawings';
import { HomeBand } from '@/features/home/components/home-band';
import { SampleText } from '@/features/home/components/sample-text';
import type { Band } from '@/features/home/plan-sections';
import { readText, readValue } from '@/features/home-content/read-text';
import type { ShownContent } from '@/features/home-content/server/public-content';
import { Picture } from '@/features/public-site/components/picture';
import type { Locale } from '@/i18n/config';

/** A large doorway that opens onto the madrasa and reaches into the section above. */
export async function HomeMadrasa({ band, content: { values, isSample }, locale, visitHref }: { band: Band; content: ShownContent; locale: Locale; visitHref?: string }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const text = readText(values, 'text', locale);
  const picture = readValue(values, 'imageUrl');
  const link = readValue(values, 'linkUrl');
  const target = link || visitHref;

  return (
    <HomeBand band={band} isOverlapping>
      <div className="grid gap-x-20 gap-y-10 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:max-lg:gap-x-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="relative -mt-36 w-[86%] self-start max-w-xl md:-mt-52 md:w-full">
          <ArchLine className="absolute -inset-x-3 -top-5 bottom-0 h-[calc(100%+1.25rem)] w-[calc(100%+1.5rem)] text-brand md:-inset-x-5 md:-top-8 md:h-[calc(100%+2rem)] md:w-[calc(100%+2.5rem)]" />
          {picture
            ? <div className="foil-arch open-arch relative aspect-[4/5] bg-sunken"><Picture src={picture} alt="" sizes="(min-width: 768px) 45vw, 86vw" /></div>
            : <LatticeArch className="relative w-full text-brand" />}
        </div>
        <div className="self-center md:pb-4">
          <h2 className="reveal text-title">{t('madrasaHeading')}</h2>
          <p className="mt-5 max-w-prose whitespace-pre-line text-lg"><Words>{text}</Words></p>
          {target ? <a href={target} className={`${buttonStyle('primary', 'lg')} mt-7`}>{t(link ? 'learnMore' : 'askUs')}</a> : null}
          {isSample ? <SampleText locale={locale} kind="sampleTextAndPicture" /> : <SampleNote pictures={[picture]} locale={locale} />}
        </div>
      </div>
    </HomeBand>
  );
}
