import 'server-only';
import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { SessionProvider } from '@/features/auth/components/session-context';
import { getServerSession, type AdminSession } from '@/features/auth/server/session';
import { AdminShell } from '@/features/admin/components/admin-shell';
import { NoAccess } from '@/features/admin/components/no-access';

type LocaleParams = { params?: Promise<{ locale?: string }> };
const readLocale = async (params: LocaleParams['params']) => ((await params)?.locale === 'ur' ? 'ur' : 'en');

/** The frame around every signed-in page, in English at /admin and in Urdu at /ur/admin. */
export async function AdminFrame({ children, params }: LocaleParams & { children: ReactNode }) {
  const locale = await readLocale(params);
  let session: AdminSession | null;
  try {
    session = await getServerSession();
  } catch {
    const t = await getTranslations({ locale, namespace: 'unavailable' });
    return <main role="alert" className="grid min-h-screen place-items-center p-6 text-center text-lg font-semibold">{t('records')}</main>;
  }
  if (!session) redirect(locale === 'ur' ? '/ur/admin/login' : '/admin/login');

  const { id, name, isSuper, permissions } = session;
  return (
    <SessionProvider session={{ id, name, isSuper, permissions }}>
      <AdminShell>{children}</AdminShell>
    </SessionProvider>
  );
}

/** A page that only opens for users who pass `isAllowed`. The data behind it is checked again by the API. */
export function restrictedPage<Params extends { locale?: string }>(
  isAllowed: (session: AdminSession, params: Params) => boolean,
  Page: (props: { params: Promise<Params> }) => ReactNode | Promise<ReactNode>
) {
  return async function RestrictedPage(props: { params: Promise<Params> }) {
    // When the account cannot be read, the frame around this page already says so.
    const session = await getServerSession().catch(() => null);
    if (!session) return null;
    if (!isAllowed(session, await props.params)) return <NoAccess locale={await readLocale(props.params)} />;
    return <Page {...props} />;
  };
}
