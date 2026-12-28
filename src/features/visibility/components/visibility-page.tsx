'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeading } from '@/features/admin/components/page-heading';
import { HOME_SECTIONS, PUBLIC_PAGES, type PublicPart } from '@/features/visibility/public-parts';

export default function VisibilityPage() {
  const t = useTranslations('visibility');
  const common = useTranslations('common');
  const admin = useTranslations('admin');
  const unavailable = useTranslations('unavailable');
  const [hidden, setHidden] = useState<PublicPart[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/admin/visibility', { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error())))
      .then((result) => setHidden(result.hidden))
      .catch(() => setFailed(true));
  }, []);

  async function save() {
    setSaving(true);
    try {
      const response = await fetch('/api/admin/visibility', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hidden }),
        credentials: 'include'
      });
      if (!response.ok) throw new Error();
      toast.success(t('saved'));
    } catch {
      toast.error(t('saveFailed'));
    } finally {
      setSaving(false);
    }
  }

  const groups = [
    { title: t('pages'), note: t('pagesNote'), parts: PUBLIC_PAGES },
    { title: t('homeSections'), note: t('homeNote'), parts: HOME_SECTIONS }
  ];

  return (
    <div className="space-y-5">
      <PageHeading title={t('title')} description={t('description')} />
      {failed ? <Card role="alert" className="text-rose-700">{unavailable('records')}</Card> : null}
      {!hidden && !failed ? <Card className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" />{admin('loadingRecords')}</Card> : null}
      {hidden ? (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            {groups.map((group) => (
              <Card key={group.title} className="bg-white">
                <fieldset>
                  <legend className="text-lg font-bold">{group.title}</legend>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{group.note}</p>
                  {group.parts.map((part) => (
                    <label key={part} className="flex min-h-12 cursor-pointer items-center justify-between gap-4 border-b border-slate-100 text-sm font-semibold last:border-0">
                      {t(`parts.${part}`)}
                      <input
                        type="checkbox"
                        checked={!hidden.includes(part)}
                        onChange={(event) => setHidden(event.target.checked ? hidden.filter((item) => item !== part) : [...hidden, part])}
                        className="h-5 w-5 accent-emerald-700"
                      />
                    </label>
                  ))}
                </fieldset>
              </Card>
            ))}
          </div>
          <Button onClick={save} disabled={saving} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{common('save')}</Button>
        </>
      ) : null}
    </div>
  );
}
