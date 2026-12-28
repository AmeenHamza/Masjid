'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { RecordManager } from '@/features/admin/components/record-manager';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { getResourceConfig, type ResourceConfig } from '@/features/admin/resource-config';

/** Sections that work in their own way. Each loads its code only when it is opened. */
const OWN_PAGES: Record<string, React.ComponentType<{ resource: ResourceConfig }>> = {
  'shop-records': dynamic(() => import('@/features/shops/components/admin/shops-page')),
  'prayer-times': dynamic(() => import('@/features/prayer-times/components/prayer-times-page')),
  'staff-records': dynamic(() => import('@/features/staff/components/staff-page')),
  settings: dynamic(() => import('@/features/admin/components/settings-page'))
};

export function ResourcePage({ resourceKey }: { resourceKey: string }) {
  const t = useTranslations('admin');
  const text = useRecordText();
  const resource = getResourceConfig(resourceKey);
  if (!resource) return null;

  const OwnPage = OWN_PAGES[resourceKey];
  if (OwnPage) return <OwnPage resource={resource} />;
  return <RecordManager resource={resource} title={text.title(resource)} description={t.has(`about.${resourceKey}`) ? t(`about.${resourceKey}`) : undefined} />;
}
