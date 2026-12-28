import { redirect } from 'next/navigation';

export default async function RentCollectPage({ params }: { params: Promise<{ locale: string }> }) {
  redirect(`/${(await params).locale}/admin/shop-records#rent-payment`);
}
