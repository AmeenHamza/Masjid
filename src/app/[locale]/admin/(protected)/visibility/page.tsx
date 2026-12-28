import { restrictedPage } from '@/features/admin/server/admin-page';
import VisibilityPage from '@/features/visibility/components/visibility-page';

export default restrictedPage((session) => session.isSuper, () => <VisibilityPage />);
