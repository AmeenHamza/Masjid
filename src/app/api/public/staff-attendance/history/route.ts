import { json, apiError } from '@/lib/api';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import { getPublicStaffMonth } from '@/features/staff/server/public-attendance';
import { hideComing } from '@/features/staff/server/coming-prayers';
import { STAFF_ROLES, type StaffRole } from '@/features/staff/attendance';
import { getCurrentPeriod } from '@/lib/calculations';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const role = url.searchParams.get('role') as StaffRole | null;
  const current = getCurrentPeriod();
  const month = Number(url.searchParams.get('month') ?? current.month);
  const year = Number(url.searchParams.get('year') ?? current.year);

  if (!role || !STAFF_ROLES.includes(role)) {
    return apiError('Invalid or missing role. Use Imam, Muazzin or Khadim.', 400);
  }

  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year)) {
    return apiError('Invalid month/year.', 400);
  }

  const hidden = await getHiddenParts();
  if (hidden?.includes('home-staff')) return apiError('Not found', 404);
  const days = hidden && (await getPublicStaffMonth(role, month, year));
  return days ? json({ ok: true, ...(await hideComing(days)) }) : apiError('Attendance is unavailable', 503);
}
