import { restrictedPage } from '@/features/admin/server/admin-page';
import { can, SECTIONS } from '@/features/auth/permissions';
import DeletedRecordsPage from '@/features/admin/components/deleted-records-page';

export default restrictedPage((session) => SECTIONS.some((section) => can(session, section, 'restore')), () => <DeletedRecordsPage />);
