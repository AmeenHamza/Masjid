import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';

export async function NoAccess({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: 'access' });
  return (
    <Card role="alert" className="py-10 text-center text-slate-700">
      <h1 className="text-xl font-black">{t('title')}</h1>
      <p className="mt-2 text-sm">{t('text')}</p>
    </Card>
  );
}
