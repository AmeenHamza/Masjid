'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { AdminAccount, AdminMenu } from '@/features/admin/components/admin-menu';

/** The frame of the panel: the menu stands beside the page, and behind a button on phones. */
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-page text-ink lg:grid lg:grid-cols-[17rem_1fr]">
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-line-strong bg-surface px-4 py-2 lg:hidden">
        <p className="min-w-0 text-sm font-semibold leading-6">{common('masjidName')}</p>
        <Button variant="outline" onClick={() => setIsMenuOpen(true)}><Menu aria-hidden="true" className="h-5 w-5" />{common('menu')}</Button>
      </header>
      <aside className="hidden border-e border-line-strong bg-surface p-4 lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto">
        <p className="mb-5 px-3 pt-2 font-semibold leading-7">{common('masjidName')}</p>
        <AdminMenu />
        <AdminAccount />
      </aside>
      <main className="min-w-0 p-4 lg:p-8">{children}</main>
      {isMenuOpen ? (
        <Dialog title={t('menuTitle')} closeLabel={common('close')} onClose={() => setIsMenuOpen(false)}>
          <AdminMenu onChoose={() => setIsMenuOpen(false)} />
          <AdminAccount />
        </Dialog>
      ) : null}
    </div>
  );
}
