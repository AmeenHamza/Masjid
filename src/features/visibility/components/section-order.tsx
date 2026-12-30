'use client';

import { useRef, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { MovableSection } from '@/features/visibility/public-parts';

type Props = { order: MovableSection[]; renderBox: (section: MovableSection) => ReactNode; onChange: (order: MovableSection[]) => void };

/** The sections of Home in their order, with two buttons to move each. */
export function SectionOrder({ order, renderBox, onChange }: Props) {
  const t = useTranslations('visibility');
  const said = useRef<HTMLParagraphElement>(null);

  function move(from: number, to: number) {
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
    if (said.current) said.current.textContent = t('moved', { section: t(`parts.${order[from]}`), place: String(to + 1) });
  }

  return (
    <>
      <ol className="divide-y divide-line">
        {order.map((section, index) => {
          const name = t(`parts.${section}`);
          return (
            <li key={section} className="flex items-center gap-2 py-1">
              <div className="min-w-0 flex-1">{renderBox(section)}</div>
              <Button variant="outline" size="sm" className="w-11 px-0" aria-label={t('moveUp', { section: name })} disabled={index === 0} onClick={() => move(index, index - 1)}><ArrowUp aria-hidden="true" className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" className="w-11 px-0" aria-label={t('moveDown', { section: name })} disabled={index === order.length - 1} onClick={() => move(index, index + 1)}><ArrowDown aria-hidden="true" className="h-4 w-4" /></Button>
            </li>
          );
        })}
      </ol>
      <p ref={said} aria-live="polite" className="sr-only" />
    </>
  );
}
