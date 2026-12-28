import { restrictedPage } from '@/features/admin/server/admin-page';
import UsersPage from '@/features/users/components/users-page';

export default restrictedPage((session) => session.isSuper, () => <UsersPage />);
