import { restrictedPage } from '@/features/admin/server/admin-page';
import { can } from '@/features/auth/permissions';
import NotificationsPage from '@/features/notifications/components/notifications-page';

export default restrictedPage((session) => can(session, 'notifications', 'view'), () => <NotificationsPage />);
