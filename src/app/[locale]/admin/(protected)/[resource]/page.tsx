import { notFound } from 'next/navigation';
import { ResourcePage } from '@/features/admin/components/resource-page';
import { getResourceConfig } from '@/features/admin/resource-config';
import { restrictedPage } from '@/features/admin/server/admin-page';
import { can, type Section } from '@/features/auth/permissions';

export default restrictedPage<{ locale?: string; resource: string }>(
  (session, { resource }) => {
    if (!getResourceConfig(resource)) notFound();
    return can(session, resource as Section, 'view');
  },
  async ({ params }) => <ResourcePage resourceKey={(await params).resource} />
);
