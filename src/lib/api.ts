import { NextResponse } from 'next/server';
import { RequestError } from '@/server/request-error';

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function apiError(message: string, status = 400, details?: unknown) {
  return json({ ok: false, message, details }, { status });
}

/** Turns a RequestError into its message and status, and anything else into a plain 500 or `fallback`. */
export function handleErrors<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>, fallback = 'Something went wrong. Please try again.', status = 500) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof RequestError) return apiError(error.message, error.status);
      console.error('[api]', error);
      return apiError(fallback, status);
    }
  };
}
