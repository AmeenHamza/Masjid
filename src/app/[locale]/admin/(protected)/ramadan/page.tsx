import { GroupedRecords } from '@/features/admin/components/grouped-records';
import { getRecordGroups } from '@/features/admin/record-groups';
import { restrictedPage } from '@/features/admin/server/admin-page';
import { can } from '@/features/auth/permissions';

export default restrictedPage((session) => getRecordGroups('ramadan').some(({ section }) => can(session, section, 'view')), () => <GroupedRecords page="ramadan" />);
