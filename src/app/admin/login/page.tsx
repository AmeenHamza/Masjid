import { redirect } from 'next/navigation';
import { getServerSession } from '@/features/auth/server/session';
import { AdminLoginForm } from '@/features/auth/components/admin-login-form';

export default async function AdminLoginPage() {
  // If the account cannot be read, signing in says so.
  if (await getServerSession().catch(() => null)) redirect('/admin');
  return <AdminLoginForm />;
}
