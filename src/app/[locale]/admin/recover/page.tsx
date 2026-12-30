import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { RecoveryForm } from '@/features/recovery/components/recovery-form';
import { readLocale } from '@/i18n/config';
import { resolveRecoveryKey } from '@/server/environment';

/** Does not exist unless a good ADMIN_RECOVERY_KEY is set. No menu, page or sitemap names it. */
export default async function RecoverPage({ params }: { params: Promise<{ locale: string }> }) {
  if (!resolveRecoveryKey()) notFound();
  const locale = readLocale((await params).locale);
  const { recovery } = await getMessages({ locale });
  return (
    <NextIntlClientProvider locale={locale} messages={{ recovery }} timeZone="Asia/Karachi">
      <RecoveryForm login={locale === 'ur' ? '/ur/admin/login' : '/admin/login'} />
    </NextIntlClientProvider>
  );
}
