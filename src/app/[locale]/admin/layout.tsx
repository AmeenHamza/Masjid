import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { getMessages } from 'next-intl/server';
import { AdminProviders } from '@/features/admin/components/admin-providers';
import { readLocale } from '@/i18n/config';

// Admin pages belong to one person: never stored, never listed by search engines.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = readLocale((await params).locale);
  // Sent only to the recovery page itself, so no other page mentions it.
  const { recovery: _recovery, ...messages } = await getMessages({ locale });
  return <AdminProviders locale={locale} messages={messages}>{children}</AdminProviders>;
}
