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
import { HOME_SECTIONS, PUBLIC_PAGES, type PublicPart } from '@/features/visibility/public-parts';

export default function VisibilityPage() {
  const t = useTranslations('visibility');
  const common = useTranslations('common');
  const { data, status } = useData<{ hidden: PublicPart[] }>('/api/admin/visibility');
  const [changed, setChanged] = useState<PublicPart[] | null>(null);
  const [busy, setBusy] = useState(false);
  const hidden = changed ?? data?.hidden;

  async function save() {
    setBusy(true);
    const { ok } = await send('/api/admin/visibility', 'PUT', { hidden });
    if (ok) toast.success(t('saved'));
    else toast.error(t('saveFailed'));
    setBusy(false);
  }

  const groups = [
    { title: t('pages'), note: t('pagesNote'), parts: PUBLIC_PAGES },
    { title: t('homeSections'), note: t('homeNote'), parts: HOME_SECTIONS }
  ];

  return (
    <div className="space-y-4">
      <PageHeading title={t('title')} description={t('description')} />
      <LoadState status={status} />
      {hidden ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {groups.map((group) => (
              <Card key={group.title}>
                <CardTitle note={group.note}>{group.title}</CardTitle>
                <div role="group" aria-label={group.title} className="divide-y divide-line">
                  {group.parts.map((part) => (
                    <Checkbox
                      key={part}
                      label={t(`parts.${part}`)}
                      checked={!hidden.includes(part)}
                      onChange={(event) => setChanged(event.target.checked ? hidden.filter((item) => item !== part) : [...hidden, part])}
                    />
                  ))}
                </div>
              </Card>
            ))}
          </div>
          <Button onClick={save} busy={busy}>{common('save')}</Button>
        </>
      ) : null}
    </div>
  );
}
