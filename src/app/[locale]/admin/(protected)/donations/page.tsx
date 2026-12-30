import { GroupedRecords } from '@/features/admin/components/grouped-records';
import { restrictedPage } from '@/features/admin/server/admin-page';
import { can } from '@/features/auth/permissions';

export default restrictedPage((session) => can(session, 'donations', 'view'), () => <GroupedRecords page="donations" />);
