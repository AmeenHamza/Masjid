import { restrictedPage } from '@/features/admin/server/admin-page';
import DonateAccountsPage from '@/features/home-content/components/donate-accounts-page';

export default restrictedPage((session) => session.isSuper, () => <DonateAccountsPage />);
