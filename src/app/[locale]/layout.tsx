import '../globals.css';
import type { Metadata, Viewport } from 'next';
import { Noto_Naskh_Arabic, Plus_Jakarta_Sans } from 'next/font/google';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { readLocale } from '@/i18n/config';

const englishFont = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-sans' });
// Loaded only when Urdu text is on the page.
const urduFont = Noto_Naskh_Arabic({ subsets: ['arabic'], variable: '--font-urdu', preload: false });

/** Runs before the page is painted: the right colours at once, and keeps the browser's offer to install for our own button. */
const START_SCRIPT = `try{if(localStorage.theme==='dark'&&!/^(\\/ur)?\\/admin/.test(location.pathname))document.documentElement.classList.add('dark')}catch(e){}addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.installEvent=e;dispatchEvent(new Event('installable'))})`;

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = readLocale((await params).locale);
  return {
    title: 'Jamia Masjid Noorani & Madrasa',
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
    manifest: `/api/public/manifest/${locale}`,
    icons: { apple: '/icons/apple-touch-icon.png' }
  };
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0E5A45' };

/** Every address is answered below /en or /ur; see src/middleware.ts. */
export default async function RootLayout({ children, params }: Params & { children: ReactNode }) {
  const locale = readLocale((await params).locale);
  setRequestLocale(locale);

  return (
    <html lang={locale} dir={locale === 'ur' ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: START_SCRIPT }} />
      </head>
      <body className={`${englishFont.variable} ${urduFont.variable} min-h-screen bg-background font-sans antialiased`}>{children}</body>
    </html>
  );
}
