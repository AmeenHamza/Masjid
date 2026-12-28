import { apiError, json } from '@/lib/api';
import { getStaffAttendanceOverview } from '@/features/staff/server/staff-attendance';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return json({ ok: true, roles: await getStaffAttendanceOverview() });
  } catch {
    return apiError('Attendance is unavailable', 503);
  }
}
