import { getTranslations } from 'next-intl/server';
import { Notice } from '@/components/ui/feedback';

export async function NoAccess({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: 'access' });
  return (
    <Notice tone="warn" role="alert">
      <h1 className="text-subheading">{t('title')}</h1>
      <p className="mt-1">{t('text')}</p>
    </Notice>
  );
}
