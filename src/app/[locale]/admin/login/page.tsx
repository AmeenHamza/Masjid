import { redirect } from 'next/navigation';
import { getServerSession } from '@/features/auth/server/session';
import { AdminLoginForm } from '@/features/auth/components/admin-login-form';

export default async function AdminLoginPage() {
  const session = await getServerSession();
  if (session) {
    redirect('/admin');
  }

  return <AdminLoginForm localeAware />;
}
