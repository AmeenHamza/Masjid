'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/control';
import { LoadState } from '@/features/admin/components/load-state';
import { PageHeading } from '@/features/admin/components/page-heading';
import { useData } from '@/features/admin/hooks/use-data';
import { send } from '@/features/admin/send';
import { SectionOrder } from '@/features/visibility/components/section-order';
import { PUBLIC_PAGES, type MovableSection, type PublicPart } from '@/features/visibility/public-parts';

type Layout = { hidden: PublicPart[]; homeOrder: MovableSection[] };

export default function VisibilityPage() {
  const t = useTranslations('visibility');
  const common = useTranslations('common');
  const { data, status } = useData<Layout>('/api/admin/visibility');
  const [changed, setChanged] = useState<Layout | null>(null);
  const [busy, setBusy] = useState(false);
  const layout = changed ?? data;

  async function save() {
    if (!layout) return;
    setBusy(true);
    const { ok } = await send('/api/admin/visibility', 'PUT', { hidden: layout.hidden, homeOrder: layout.homeOrder });
    if (ok) toast.success(t('saved'));
    else toast.error(t('saveFailed'));
    setBusy(false);
  }

  const box = (part: PublicPart) => layout ? (
    <Checkbox
      key={part}
      label={t(`parts.${part}`)}
      checked={!layout.hidden.includes(part)}
      onChange={(event) => setChanged({ ...layout, hidden: event.target.checked ? layout.hidden.filter((item) => item !== part) : [...layout.hidden, part] })}
    />
  ) : null;

  return (
    <div className="space-y-4">
      <PageHeading title={t('title')} description={t('description')} />
      <LoadState status={status} />
      {layout ? (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <CardTitle note={t('homeNote')}>{t('homeSections')}</CardTitle>
              <div role="group" aria-label={t('homeSections')} className="divide-y divide-line">
                {box('home-prayer-times')}
                <SectionOrder order={layout.homeOrder} renderBox={box} onChange={(homeOrder) => setChanged({ ...layout, homeOrder })} />
                {box('home-visit')}
              </div>
            </Card>
            <Card>
              <CardTitle note={t('pagesNote')}>{t('pages')}</CardTitle>
              <div role="group" aria-label={t('pages')} className="divide-y divide-line">{PUBLIC_PAGES.map(box)}</div>
            </Card>
          </div>
          <Button onClick={save} busy={busy}>{common('save')}</Button>
        </>
      ) : null}
    </div>
  );
}
