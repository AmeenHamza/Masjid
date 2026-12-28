'use client';

import type { ReactNode } from 'react';
import { usePrayers } from '@/features/courtyard/components/prayer-provider';
import type { PrayerKey } from '@/features/prayer-times/prayer-activity';

export type PrayerSlab = { key: PrayerKey; name: string; /** Null when it is not known. */ time: string | null; word: ReactNode };

type Props = { slabs: PrayerSlab[]; label: string; missing: string; isUrdu: boolean };

/** Every prayer with its time. A tap shows the courtyard in the light of that prayer; a second tap goes back. */
export function PrayerChoice({ slabs, label, missing, isUrdu }: Props) {
  const { chosen, choose } = usePrayers();
  const button = (slab: PrayerSlab) => ({
    type: 'button' as const,
    'data-prayer': slab.key,
    'aria-pressed': chosen === slab.key,
    disabled: !slab.time,
    onClick: () => choose(slab.key)
  });

  if (isUrdu) {
    return (
      <div role="group" aria-label={label} className="gutter grid grid-cols-3 items-end gap-x-2 gap-y-6 [--arch-height:10rem] sm:gap-x-4 md:grid-cols-6 md:[--arch-height:15rem]">
        {slabs.map((slab) => (
          <button key={slab.key} {...button(slab)} className="prayer-arch flex flex-col items-center justify-end px-1 pb-3 md:pb-5">
            <span className="text-lg font-semibold md:text-heading">{slab.name}</span>
            <Time slab={slab} missing={missing} className="text-lg md:text-subheading" />
          </button>
        ))}
      </div>
    );
  }

  return (
    <div role="group" aria-label={label} className="gutter relative mt-auto grid grid-cols-2 gap-[3px] pb-7 pt-24 sm:grid-cols-3 lg:grid-cols-6">
      {slabs.map((slab) => (
        <button key={slab.key} {...button(slab)} className="prayer-slab min-h-[4.75rem] px-4 py-3 text-start">
          <span className="flex items-center justify-between gap-2 text-sm"><span>{slab.name}</span>{slab.word}</span>
          <Time slab={slab} missing={missing} className="text-subheading" />
        </button>
      ))}
    </div>
  );
}

function Time({ slab, missing, className }: { slab: PrayerSlab; missing: string; className: string }) {
  return slab.time ? <bdi dir="ltr" lang="en" className={`block whitespace-nowrap font-semibold tabular-nums ${className}`}>{slab.time}</bdi> : <span className="block text-sm">{missing}</span>;
}
