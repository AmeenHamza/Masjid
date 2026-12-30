import { headers } from 'next/headers';
import { connectToDatabase, withTransaction } from '@/server/db/connect';
import { apiError, handleErrors, json } from '@/lib/api';
import { requirePermission } from '@/features/auth/server/authorize';
import { CustomRole } from '@/features/staff/models/CustomRole';
import { customRoleSchema } from '@/features/admin/validators';
import { recordHistory } from '@/features/history/server/audit';
import { rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const DEFAULT_ROLES = ['Imam', 'Muazzin', 'Khadim'];

// GET: returns every role (built-in + any admin-created custom role).
// Used by all role dropdowns in the admin UI so they stay in sync
// whenever a new role is added.
export const GET = handleErrors(async () => {
  await requirePermission('staff-records', 'view');

  await connectToDatabase();
  const custom = await CustomRole.find({}, { name: 1 }).sort({ name: 1 }).lean<Array<{ name?: string }>>();

  const seen = new Set<string>();
  const roles: string[] = [];
  for (const name of [...DEFAULT_ROLES, ...custom.map((entry) => String(entry.name ?? '').trim())]) {
    const trimmed = name.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    roles.push(trimmed);
  }

  return json({ ok: true, roles, defaults: DEFAULT_ROLES });
});

// POST: creates a new custom role. Rejects duplicates (case-insensitive)
// and the built-in role names, so the dropdown stays clean.
export const POST = handleErrors(async (request: Request) => {
  const headerList = await headers();
  const ip = headerList.get('x-forwarded-for') || 'unknown';
  const limit = rateLimit(`role-post:${ip}`, 30, 60_000);
  if (!limit.allowed) return apiError('Rate limit exceeded', 429);

  const session = await requirePermission('staff-records', 'add');

  const body = await request.json().catch(() => null);
  const parsed = customRoleSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('Please enter a valid role name.', 400, parsed.error.flatten());
  }

  const name = parsed.data.name.trim();
  const lowered = name.toLowerCase();
  if (DEFAULT_ROLES.some((role) => role.toLowerCase() === lowered)) {
    return apiError('This role already exists.', 409);
  }

  await connectToDatabase();
  const existing = await CustomRole.findOne({ name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }).lean();
  if (existing) {
    return apiError('This role already exists.', 409);
  }

  try {
    const created = await withTransaction(async (transaction) => {
      const [role] = await CustomRole.create([{ name, addedBy: session.id }], { session: transaction });
      await recordHistory([{ action: 'create', resource: 'staff-roles', after: role.toObject() }], session, transaction);
      return role;
    });
    return json({ ok: true, item: created }, { status: 201 });
  } catch {
    return apiError('Unable to create role. Please try again.', 400);
  }
});
