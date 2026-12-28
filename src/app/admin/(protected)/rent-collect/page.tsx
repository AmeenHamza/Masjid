import { redirect } from 'next/navigation';

/** Rent is entered in one place only, so there is one set of balances. Old links and bookmarks still work. */
export default function RentCollectPage() {
  redirect('/admin/shop-records#rent-payment');
}
