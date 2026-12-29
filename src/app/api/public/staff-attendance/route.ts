import { apiError, json } from '@/lib/api';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import { hideComingToday } from '@/features/staff/server/coming-prayers';
import { getPublicStaffAttendance } from '@/features/staff/server/public-attendance';

export const dynamic = 'force-dynamic';

export async function GET() {
  const hidden = await getHiddenParts();
  if (hidden?.includes('home-staff')) return apiError('Not found', 404);
  const roles = hidden && (await getPublicStaffAttendance());
  return roles ? json({ ok: true, roles: await hideComingToday(roles) }) : apiError('Attendance is unavailable', 503);
}
