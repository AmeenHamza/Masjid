import { redirect } from 'next/navigation';
import { getServerSession } from '@/features/auth/server/session';
import { AdminLoginForm } from '@/features/auth/components/admin-login-form';

// If the account cannot be read, signing in says so.
export default async function AdminLoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const home = (await params).locale === 'ur' ? '/ur/admin' : '/admin';
  if (await getServerSession().catch(() => null)) redirect(home);
  return <AdminLoginForm home={home} />;
}
