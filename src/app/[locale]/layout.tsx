import '../globals.css';
import type { Metadata, Viewport } from 'next';
import { Noto_Naskh_Arabic, Plus_Jakarta_Sans } from 'next/font/google';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { readLocale } from '@/i18n/config';

const englishFont = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-sans' });
// Loaded only when Urdu text is on the page.
const urduFont = Noto_Naskh_Arabic({ subsets: ['arabic'], variable: '--font-urdu', preload: false });

/** Runs before the page is painted, so it never flashes in the wrong colours. */
const THEME_SCRIPT = `try{if(localStorage.theme==='dark'&&!/^(\\/ur)?\\/admin/.test(location.pathname))document.documentElement.classList.add('dark')}catch(e){}`;

export const metadata: Metadata = {
  title: 'Jamia Masjid Noorani & Madrasa',
  description: 'Official bilingual web application for Jamia Masjid Noorani & Madrasa, Korangi No. 1, Karachi.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000')
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

/** Every address is answered below /en or /ur; see src/middleware.ts. */
export default async function RootLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = readLocale((await params).locale);
  setRequestLocale(locale);

  return (
    <html lang={locale} dir={locale === 'ur' ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className={`${englishFont.variable} ${urduFont.variable} min-h-screen bg-background font-sans antialiased`}>{children}</body>
    </html>
  );
}
