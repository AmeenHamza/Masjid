import { getTranslations } from 'next-intl/server';
import { AnnouncementBanner } from '@/features/announcements/components/announcement-banner';
import { AnnouncementPopup } from '@/features/announcements/components/announcement-popup';
import { BANNER_SCRIPT } from '@/features/announcements/seen';
import { getAnnouncements } from '@/features/announcements/server/public-announcements';
import type { Locale } from '@/i18n/config';

export async function Announcements({ locale }: { locale: Locale }) {
  const [items, t] = await Promise.all([getAnnouncements(locale), getTranslations({ locale, namespace: 'announcements' })]);
  const banners = items.filter((item) => item.style === 'Banner');
  const popups = items.filter((item) => item.style !== 'Banner');

  return (
    <>
      {banners.length ? (
        <>
          <AnnouncementBanner banners={banners} closeLabel={t('close')} regionLabel={t('region')} />
          <script dangerouslySetInnerHTML={{ __html: BANNER_SCRIPT }} />
        </>
      ) : null}
      {popups.length ? <AnnouncementPopup popups={popups} closeLabel={t('close')} readLabel={t('read')} /> : null}
    </>
  );
}
