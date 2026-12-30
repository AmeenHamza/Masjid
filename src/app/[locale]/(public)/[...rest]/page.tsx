import { notFound } from 'next/navigation';

export const dynamic = 'force-static';

/** Any other address, so visitors get this site's own "does not exist" page. */
export default function UnknownPage() {
  notFound();
}
