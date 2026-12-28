export const dynamic = 'force-dynamic';

import { getSummaryMetrics, getGallery, getProjects, getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import { AdminDashboardContent } from '@/features/admin/components/admin-dashboard-content';

export default async function AdminDashboardPage() {
  const [metrics, gallery, projects, prayers] = await Promise.all([
    getSummaryMetrics(),
    getGallery(),
    getProjects(),
    getTodayPrayerTimes()
  ]);

  return <AdminDashboardContent metrics={metrics} gallery={gallery} projects={projects} prayers={prayers} />;
}
