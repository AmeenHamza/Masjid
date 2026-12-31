'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';
import { CrossMark } from '@/components/ui/sheet';
import type { ShownAnnouncement } from '@/features/announcements/announcement';
import { markSeen, readSeen } from '@/features/announcements/seen';
import { readScript } from '@/features/content/written-words';
import { getTodayKey } from '@/lib/calculations';

const useBrowserLayoutEffect = typeof window === 'undefined' ? () => undefined : useLayoutEffect;

/**
 * A strip above the page. Only the browser knows what the visitor has closed,
 * so all of them start hidden and one is shown directly on the page.
 */
export function AnnouncementBanner({ banners, closeLabel, regionLabel }: { banners: ShownAnnouncement[]; closeLabel: string; regionLabel: string }) {
  const list = useRef<HTMLDivElement>(null);

  const showBanner = useCallback(() => {
    const seen = readSeen();
    const today = getTodayKey();
    let isShown = false;
    for (const element of Array.from(list.current?.children ?? []) as HTMLElement[]) {
      const { id = '', from = '', until = '' } = element.dataset;
      const isNext: boolean = !isShown && !seen.includes(id) && from <= today && today <= until;
      element.hidden = !isNext;
      isShown ||= isNext;
    }
  }, []);
  useBrowserLayoutEffect(showBanner, [banners, showBanner]);

  return (
    <div ref={list} role="region" aria-label={regionLabel}>
      {banners.map((banner) => (
        <div key={banner.id} data-id={banner.id} data-from={banner.from} data-until={banner.until} hidden suppressHydrationWarning className="bg-deep text-on-night">
          <div className="gutter flex items-start gap-3 py-1">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 py-2 has-[strong:lang(ur)]:pb-0.5 has-[strong:lang(ur)]:pt-3.5">
              <p className="min-w-0" {...readScript(`${banner.title} ${banner.text}`)}><strong {...readScript(banner.title)}>{banner.title}</strong>{banner.text ? <span className="ms-2" {...readScript(banner.text)}>{banner.text}</span> : null}</p>
              {banner.amount ? <p className="font-semibold tabular-nums">{banner.amount}</p> : null}
              {banner.button ? <a href={banner.button.href} className="inline-flex min-h-11 items-center font-semibold underline" {...readScript(banner.button.label)}>{banner.button.label}</a> : null}
            </div>
            <button
              type="button"
              aria-label={closeLabel}
              onClick={() => {
                markSeen(banner.id);
                showBanner();
              }}
              className="-me-3 grid h-11 w-11 shrink-0 place-items-center"
            >
              <CrossMark />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
