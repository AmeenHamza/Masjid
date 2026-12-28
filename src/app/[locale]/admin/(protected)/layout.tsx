import { requireAdmin } from '@/features/auth/server/session';
import { AdminShell } from '@/features/admin/components/admin-shell';
import type { ReactNode } from 'react';

export default async function ProtectedAdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireAdmin();
  return <AdminShell>{children}</AdminShell>;
}
