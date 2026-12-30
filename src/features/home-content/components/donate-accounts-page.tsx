'use client';

import { useTranslations } from 'next-intl';
import { Notice } from '@/components/ui/feedback';
import { PageHeading } from '@/features/admin/components/page-heading';
import { ContentCard } from '@/features/home-content/components/content-card';

/** For super admins only. */
export default function DonateAccountsPage() {
  const t = useTranslations('homeContent');
  return (
    <div className="space-y-4">
      <PageHeading title={t('donatePage')} description={t('donateDescription')} />
      <Notice tone="warn">{t('donateWarning')}</Notice>
      <ContentCard part="donate" canEdit />
    </div>
  );
}
