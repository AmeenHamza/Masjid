import type { RecoveryAnswer, RecoveryProblem } from '@/features/recovery/recovery-answer';
import { checkRecoveryKey, KeyAlreadyUsedError } from '@/features/recovery/server/recovery-key';
import { recover } from '@/features/recovery/server/recovery-service';
import { isSameOrigin } from '@/features/recovery/server/same-origin';
import { json } from '@/lib/api';
import { resolveRecoveryKey } from '@/server/environment';
import { RequestError } from '@/server/request-error';

export const dynamic = 'force-dynamic';

const STATUS: Record<RecoveryProblem, number> = { refused: 401, tooMany: 429, invalid: 400, emailTaken: 409, unknownEmail: 422, disabled: 409, limited: 409, failed: 503 };
const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

const answer = (result: RecoveryAnswer) => json(result, { status: result.ok ? 200 : STATUS[result.problem], headers: PRIVATE });
const refuse = (problem: RecoveryProblem) => answer({ ok: false, problem });
const notThere = () => new Response(null, { status: 404, headers: PRIVATE });

/** Lets the owner back in with ADMIN_RECOVERY_KEY when nobody can sign in. docs/users-and-permissions.md */
export async function POST(request: Request) {
  const key = resolveRecoveryKey();
  if (!key) return notThere();
  if (!isSameOrigin(request.headers) || !request.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 403, headers: PRIVATE });

  try {
    // Vercel writes this header itself, so a visitor cannot choose it there.
    const address = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    const body: unknown = await request.json().catch(() => null);
    const { key: typed, ...rest } = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
    // Before anything else: nobody without the key learns whether the rest makes sense or which accounts exist.
    const verdict = await checkRecoveryKey(typeof typed === 'string' ? typed.trim() : '', key, address);
    if (verdict !== 'ok') return refuse(verdict);
    return answer(await recover(rest, key));
  } catch (error) {
    if (error instanceof KeyAlreadyUsedError) return refuse('refused');
    if (error instanceof RequestError && error.status === 409) return refuse('emailTaken');
    // Only the kind of error: its text could repeat what was typed.
    console.error('[recovery]', error instanceof Error ? error.name : 'unknown error');
    return refuse('failed');
  }
}

export { notThere as GET, notThere as PUT, notThere as PATCH, notThere as DELETE, notThere as OPTIONS };
