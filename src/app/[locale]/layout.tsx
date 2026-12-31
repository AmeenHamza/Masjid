import '../globals.css';
import '../scenes.css';
import '../notice.css';
import '../home.css';
import type { Metadata, Viewport } from 'next';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { LANGUAGE_COOKIE } from '@/i18n/address-rules';
import { readLocale } from '@/i18n/config';

/** Letters of Urdu are only fetched at once where most of the text is Urdu. */
const FONTS = { en: ['readex-pro-1'], ur: ['readex-pro-1', 'nastaliq-urdu-1'] };

/** Runs before the page is painted: the right colours at once. Remembers a language that was opened by its address, because links on the page have none in them. Keeps the browser's offer to install for our own button. */
const START_SCRIPT = `try{if(localStorage.theme==='dark'&&!/^(\\/ur)?\\/admin/.test(location.pathname))document.documentElement.classList.add('dark')}catch(e){}var m=/^\\/(en|ur)(?=\\/|$)(?!\\/admin(\\/|$))/.exec(location.pathname);if(m)document.cookie='${LANGUAGE_COOKIE}='+m[1]+'; path=/; max-age=31536000; samesite=lax';addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.installEvent=e;dispatchEvent(new Event('installable'))})`;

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

/** Every address is answered below /en or /ur; see src/i18n/address-rules.ts. */
export default async function RootLayout({ children, params }: Params & { children: ReactNode }) {
  const locale = readLocale((await params).locale);
  setRequestLocale(locale);

  return (
    <html lang={locale} dir={locale === 'ur' ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <head>
        {FONTS[locale].map((font) => <link key={font} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={`/fonts/${font}.woff2`} />)}
        <script dangerouslySetInnerHTML={{ __html: START_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
