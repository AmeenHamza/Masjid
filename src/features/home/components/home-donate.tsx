import { getTranslations } from 'next-intl/server';
import { Words } from '@/features/content/components/words';
import { CopyButton } from '@/features/home/components/copy-button';
import { ArchLine, DoorwayLine, Lantern } from '@/features/home/components/drawings';
import { HomeBand } from '@/features/home/components/home-band';
import { SampleText } from '@/features/home/components/sample-text';
import { groupNumber, listDonationMethods } from '@/features/home/donation-methods';
import type { Band } from '@/features/home/plan-sections';
import { readText } from '@/features/home-content/read-text';
import type { ShownContent } from '@/features/home-content/server/public-content';
import type { Locale } from '@/i18n/config';

/** The accounts of the masjid inside one great doorway: the only green section. */
export async function HomeDonate({ band, content: { values, isSample }, locale }: { band: Band; content: ShownContent; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const note = readText(values, 'note', locale);
  const copyTexts = { copy: t('copy'), copied: t('copied'), failed: t('copyFailed') };

  return (
    <HomeBand band={band}>
      <div className="relative mx-auto max-w-4xl pt-52 sm:px-14 sm:pb-6 md:pt-56">
        <ArchLine isClosed className="absolute inset-x-0 top-0 h-44 w-full text-gold sm:hidden" />
        <DoorwayLine className="absolute inset-x-0 top-0 h-full w-full text-gold max-sm:hidden" />
        <Lantern className="absolute start-1/2 top-3 h-28 -translate-x-1/2 text-gold md:top-4 md:h-40 rtl:translate-x-1/2" />
        <div className="text-center">
          <h2 className="reveal text-title">{t('donateHeading')}</h2>
          <p className="mx-auto mt-4 max-w-[46ch] md:max-lg:max-w-xs">{t('donateText')}</p>
          {note ? <p className="mx-auto mt-3 max-w-[46ch] whitespace-pre-line"><Words>{note}</Words></p> : null}
        </div>
        {isSample ? <div className="mx-auto w-fit max-w-[21rem] lg:max-w-none"><SampleText locale={locale} kind="sampleAccounts" /></div> : null}
        <ul className="mt-10 divide-y divide-on-night/30">
          {listDonationMethods(values).map((method) => (
            <li key={method.key} className="grid gap-x-8 gap-y-3 py-6 md:grid-cols-[12rem_minmax(0,1fr)]">
              <div>
                <h3 className="text-subheading">{t(method.key)}</h3>
                {method.bankName ? <p><Words>{method.bankName}</Words></p> : null}
              </div>
              <div className="space-y-3">
                <dl><dt className="text-sm">{t('accountName')}</dt><dd className="font-medium"><Words>{method.owner}</Words></dd></dl>
                {method.numbers.map((number) => (
                  <div key={number.kind} className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                    <dl className="min-w-0"><dt className="text-sm">{t(number.kind)}</dt><dd className={`break-words font-medium tabular-nums ${number.kind === 'iban' ? 'sm:text-subheading' : 'text-subheading'}`}><bdi dir="ltr" lang="en">{groupNumber(number)}</bdi></dd></dl>
                    <CopyButton value={number.value} label={`${t(method.key)}, ${t(number.kind)}`} texts={copyTexts} />
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </HomeBand>
  );
}
