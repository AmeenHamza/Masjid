import Link from 'next/link';
import en from '../../messages/en.json';
import ur from '../../messages/ur.json';

/** In both languages: an address that does not exist has no language. */
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10 text-center">
      <div>
        <h1 className="text-2xl font-black">{en.notFound.title}</h1>
        <p lang="ur" dir="rtl" className="mt-3 text-2xl font-bold">{ur.notFound.title}</p>
        <Link href="/" className="mt-8 inline-flex min-h-11 items-center rounded-full bg-emerald-700 px-6 font-semibold text-white">
          {en.notFound.home} / <span lang="ur" className="ms-1">{ur.notFound.home}</span>
        </Link>
      </div>
    </main>
  );
}
