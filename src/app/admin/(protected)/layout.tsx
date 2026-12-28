import type { ReactNode } from 'react';
import { requireAdmin } from '@/features/auth/server/session';
import { AdminShell } from '@/features/admin/components/admin-shell';

export default async function AdminProtectedLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <AdminShell>{children}</AdminShell>;
}
