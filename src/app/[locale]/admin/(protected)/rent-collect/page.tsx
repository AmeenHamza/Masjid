import { redirect } from 'next/navigation';

/** Rent is entered in one place only, so there is one set of balances. Old links and bookmarks still work. */
export default async function RentCollectPage({ params }: { params: Promise<{ locale: string }> }) {
  redirect(`${(await params).locale === 'ur' ? '/ur' : ''}/admin/shop-records#rent-payment`);
}
