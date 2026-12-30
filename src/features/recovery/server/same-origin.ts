import 'server-only';
import { getRuntimeEnvironment } from '@/server/environment';

/** True only for a request that a page of this same site sent, on the live site only over HTTPS. */
export function isSameOrigin(headers: Headers) {
  const site = headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  try {
    const { host, protocol } = new URL(headers.get('origin') ?? '');
    if (getRuntimeEnvironment() === 'live' && protocol !== 'https:') return false;
    return host === (headers.get('host') ?? '').toLowerCase();
  } catch {
    return false;
  }
}
