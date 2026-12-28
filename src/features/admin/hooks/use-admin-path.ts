import { usePathname } from 'next/navigation';

/** The panel exists in English at /admin and in Urdu at /ur/admin; links stay in the chosen one. */
export function useAdminPath() {
  const pathname = usePathname();
  const prefix = pathname.match(/^\/(en|ur)(?=\/admin)/)?.[0] ?? '';
  const path = pathname.slice(prefix.length);
  return { path, prefix, otherLanguage: prefix === '/ur' ? path : `/ur${path}` };
}
