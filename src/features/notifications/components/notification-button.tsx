import { getTranslations } from 'next-intl/server';
import { NotificationSettings, type NotificationTexts } from '@/features/notifications/components/notification-settings';
import { REMINDER_MINUTES } from '@/features/notifications/reminders';
import { getPushSettings } from '@/features/notifications/server/push-settings';
import { TOPICS } from '@/features/notifications/topics';
import { PRAYERS } from '@/features/prayer-times/prayer-moment';
import type { Locale } from '@/i18n/config';

const KEYS = ['open', 'title', 'intro', 'save', 'turnOff', 'close', 'saved', 'stopped', 'denied', 'failed', 'chooseOne', 'install', 'remindMe', 'before', 'language', 'news', 'timesNote'] as const;
const STEPS = ['share', 'add', 'reopen'] as const;

/** Nothing at all until notifications are set up on the server. */
export async function NotificationButton({ locale, className }: { locale: Locale; className?: string }) {
  const settings = await getPushSettings();
  if (!settings) return null;
  const [t, prayers] = await Promise.all([getTranslations({ locale, namespace: 'push' }), getTranslations({ locale, namespace: 'prayers' })]);
  const texts = {
    ...Object.fromEntries(KEYS.map((key) => [key, t(key)])),
    installSteps: STEPS.map((step) => t(`installSteps.${step}`)),
    topics: Object.fromEntries(TOPICS.map((topic) => [topic, t(`topics.${topic}`)])),
    prayers: Object.fromEntries(PRAYERS.map((prayer) => [prayer, prayers(prayer)])),
    minutes: Object.fromEntries(REMINDER_MINUTES.map((count) => [count, t('minutes', { count })]))
  } as NotificationTexts;
  return <NotificationSettings locale={locale} publicKey={settings.publicKey} texts={texts} className={className} />;
}
