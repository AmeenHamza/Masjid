import { json } from '@/lib/api';
import { getTodayPrayerTimes } from '@/features/public-site/server/public-data';

export async function GET() {
  return json({ ok: true, prayerTimes: await getTodayPrayerTimes() });
}
