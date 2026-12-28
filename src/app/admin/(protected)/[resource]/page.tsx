import { notFound } from 'next/navigation';
import { can, SECTIONS, type Section } from '@/features/auth/permissions';
import AdminResourcePage from '@/features/admin/components/admin-resource-page';
import { restrictedPage } from '@/features/admin/server/admin-page';

export default restrictedPage<{ locale?: string; resource: string }>(
  (session, { resource }) => {
    if (!SECTIONS.includes(resource as Section)) notFound();
    return can(session, resource as Section, 'view');
  },
  () => <AdminResourcePage />
);
