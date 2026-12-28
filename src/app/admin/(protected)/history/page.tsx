import { restrictedPage } from '@/features/admin/server/admin-page';
import { can } from '@/features/auth/permissions';
import HistoryPage from '@/features/admin/components/history-page';

export default restrictedPage((session) => can(session, 'history', 'view'), () => <HistoryPage />);
