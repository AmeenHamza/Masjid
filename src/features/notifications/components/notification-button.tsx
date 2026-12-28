import { getTranslations } from 'next-intl/server';
import { NotificationSettings, type NotificationTexts } from '@/features/notifications/components/notification-settings';
import { getPushSettings } from '@/features/notifications/server/push-service';
import { TOPICS } from '@/features/notifications/topics';
import type { Locale } from '@/i18n/config';

/** Nothing at all until notifications are set up on the server. */
export async function NotificationButton({ locale }: { locale: Locale }) {
  const settings = getPushSettings();
  if (!settings) return null;
  const t = await getTranslations({ locale, namespace: 'push' });
  const keys = ['open', 'title', 'intro', 'save', 'turnOff', 'close', 'saved', 'stopped', 'denied', 'failed', 'chooseOne', 'install'] as const;
  const texts = {
    ...Object.fromEntries(keys.map((key) => [key, t(key)])),
    topics: Object.fromEntries(TOPICS.map((topic) => [topic, t(`topics.${topic}`)]))
  } as NotificationTexts;
  return <NotificationSettings locale={locale} publicKey={settings.publicKey} texts={texts} />;
}
