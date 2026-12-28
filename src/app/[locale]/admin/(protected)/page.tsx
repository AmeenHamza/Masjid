import { getSummaryMetrics, getGallery, getProjects, getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import { AdminDashboardContent } from '@/features/admin/components/admin-dashboard-content';
import { can } from '@/features/auth/permissions';
import { getServerSession } from '@/features/auth/server/session';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const session = await getServerSession().catch(() => null);
  if (!session) return null;

  // Only what the user may see is sent to the browser.
  const sees = {
    income: can(session, 'donations', 'view') && can(session, 'shop-records', 'view'),
    donations: can(session, 'donations', 'view'),
    shops: can(session, 'shop-records', 'view'),
    projects: can(session, 'projects', 'view'),
    gallery: can(session, 'gallery', 'view')
  };
  const [metrics, gallery, projects, prayers] = await Promise.all([
    sees.donations || sees.shops ? getSummaryMetrics() : null,
    sees.gallery ? getGallery() : null,
    sees.projects ? getProjects() : null,
    getTodayPrayerTimes()
  ]);

  return (
    <AdminDashboardContent
      income={sees.income ? { value: metrics?.totalIncome } : undefined}
      donations={sees.donations ? { value: metrics?.totalDonation } : undefined}
      projects={sees.projects ? { value: projects?.length } : undefined}
      gallery={sees.gallery ? { value: gallery?.length } : undefined}
      shops={sees.shops ? {
        value: metrics && {
          period: metrics.shopPeriod,
          received: metrics.totalShopRentReceived,
          balance: metrics.totalShopBalance,
          vacated: metrics.vacatedShopBalance,
          withoutEntry: metrics.shopsWithoutEntry
        }
      } : undefined}
      prayers={prayers}
    />
  );
}
