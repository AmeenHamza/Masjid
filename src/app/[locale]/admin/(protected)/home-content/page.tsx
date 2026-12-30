import { restrictedPage } from '@/features/admin/server/admin-page';
import { can } from '@/features/auth/permissions';
import HomeContentPage from '@/features/home-content/components/home-content-page';

export default restrictedPage((session) => can(session, 'home-content', 'view'), () => <HomeContentPage />);
