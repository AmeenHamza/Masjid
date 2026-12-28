'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Languages, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buttonStyle } from '@/components/ui/button-style';
import { adminLinks } from '@/features/admin/components/admin-links';
import { useAdminPath } from '@/features/admin/hooks/use-admin-path';
import { useSession } from '@/features/auth/components/session-context';

/** The sections this user may open. */
export function AdminMenu({ onChoose }: { onChoose?: () => void }) {
  const session = useSession();
  const t = useTranslations('admin');
  const { path, prefix } = useAdminPath();

  return (
    <nav aria-label={t('menuTitle')}>
      <ul>
        {adminLinks.filter((link) => link.isAllowed(session)).map(({ href, key, icon: Icon }) => (
          <li key={href}>
            <Link
              href={prefix + href}
              onClick={onChoose}
              aria-current={path === href || (href !== '/admin' && path.startsWith(`${href}/`)) ? 'page' : undefined}
              className="flex min-h-11 items-center gap-3 rounded-control px-3 py-1.5 text-sm font-medium transition-colors duration-quick hover:bg-sunken aria-[current=page]:bg-brand aria-[current=page]:text-on-brand"
            >
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
              {t(key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Who is signed in, the other language, and signing out. */
export function AdminAccount() {
  const session = useSession();
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const { prefix, otherLanguage } = useAdminPath();

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    window.location.assign(`${prefix}/admin/login`);
  }

  return (
    <div className="mt-6 border-t border-line pt-4">
      <p className="break-words px-3 text-sm text-soft">{t('signedInAs')} <bdi className="font-semibold text-ink">{session.name}</bdi></p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={otherLanguage} className={buttonStyle('outline')}><Languages aria-hidden="true" className="h-4 w-4" />{t('language')}</Link>
        <Button variant="outline" onClick={logout}><LogOut aria-hidden="true" className="h-4 w-4 rtl:-scale-x-100" />{common('logout')}</Button>
      </div>
    </div>
  );
}
