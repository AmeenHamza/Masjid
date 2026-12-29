'use client';

import { useTranslations } from 'next-intl';
import { PageHeading } from '@/features/admin/components/page-heading';
import { useCan } from '@/features/auth/components/session-context';
import { ContentCard } from '@/features/home-content/components/content-card';
import { IslamicDateCard } from '@/features/home-content/components/islamic-date-card';

export default function HomeContentPage() {
  const t = useTranslations('homeContent');
  const canEdit = useCan('home-content')('edit');
  return (
    <div className="space-y-4">
      <PageHeading title={t('title')} description={t('description')} />
      <IslamicDateCard canEdit={canEdit} />
      {(['madrasa', 'history', 'services', 'visit'] as const).map((part) => <ContentCard key={part} part={part} canEdit={canEdit} />)}
    </div>
  );
}
