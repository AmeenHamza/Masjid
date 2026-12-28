import { apiError, json } from '@/lib/api';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import { getStaffAttendanceOverview } from '@/features/staff/server/staff-attendance';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const hidden = await getHiddenParts();
    if (!hidden) throw new Error('Unknown what is hidden');
    if (hidden.includes('home-staff')) return apiError('Not found', 404);
    return json({ ok: true, roles: await getStaffAttendanceOverview() });
  } catch {
    return apiError('Attendance is unavailable', 503);
  }
}
