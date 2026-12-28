type SendResult<T> = { ok: true; data: T } | { ok: false; message?: string; invalidFields: string[] };

/** Talks to the admin API. A refusal comes back as a result, so every form can say what was wrong. */
export async function send<T = unknown>(path: string, method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', body?: unknown): Promise<SendResult<T>> {
  try {
    const response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include'
    });
    const result = await response.json().catch(() => null);
    if (response.ok) return { ok: true, data: result as T };
    return { ok: false, message: result?.message, invalidFields: Object.keys(result?.details?.fieldErrors ?? {}) };
  } catch {
    return { ok: false, invalidFields: [] };
  }
}
