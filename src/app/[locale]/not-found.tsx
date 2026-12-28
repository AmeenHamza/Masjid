import Link from 'next/link';
import { buttonStyle } from '@/components/ui/button-style';
import en from '../../../messages/en.json';
import ur from '../../../messages/ur.json';

/** In both languages, because Next.js does not say here which one the visitor uses. */
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10 text-center">
      <div>
        <h1 lang="en" dir="ltr" className="text-heading">{en.notFound.title}</h1>
        <p lang="ur" dir="rtl" className="mt-3 text-subheading font-semibold">{ur.notFound.title}</p>
        <Link href="/" className={`${buttonStyle('primary', 'lg')} mt-8`}>
          <span lang="en">{en.notFound.home}</span> / <span lang="ur">{ur.notFound.home}</span>
        </Link>
      </div>
    </main>
  );
}
