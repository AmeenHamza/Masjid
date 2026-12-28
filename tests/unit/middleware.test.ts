import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { middleware } from '@/middleware';

const open = (path: string, language?: string) => {
  const response = middleware(new NextRequest(`https://masjid.test${path}`, language ? { headers: { cookie: `NEXT_LOCALE=${language}` } } : undefined));
  const target = new URL(response.headers.get('x-middleware-rewrite')!);
  return { page: target.pathname + target.search, remembers: response.cookies.get('NEXT_LOCALE')?.value };
};

describe('which stored page an address opens', () => {
  it('uses English until a visitor chooses Urdu', () => {
    expect(open('/')).toEqual({ page: '/en', remembers: undefined });
    expect(open('/shop', 'ur').page).toBe('/ur/shop');
    expect(open('/shop', 'xx').page).toBe('/en/shop');
  });

  it('opens and remembers the language in the address', () => {
    expect(open('/ur/gallery')).toEqual({ page: '/ur/gallery', remembers: 'ur' });
    expect(open('/en', 'ur')).toEqual({ page: '/en', remembers: 'en' });
  });

  it('keeps the language of the admin panel apart from the public pages', () => {
    expect(open('/admin/users', 'ur')).toEqual({ page: '/en/admin/users', remembers: undefined });
    expect(open('/ur/admin')).toEqual({ page: '/ur/admin', remembers: undefined });
  });

  it('only leaves the stored page when a real filter is chosen', () => {
    expect(open('/shop?month=7&year=2026').page).toBe('/en/filtered/shop?month=7&year=2026');
    expect(open('/shop?utm_source=whatsapp').page).toBe('/en/shop?utm_source=whatsapp');
    expect(open('/shop?month=').page).toBe('/en/shop?month=');
    expect(open('/urdu').page).toBe('/en/urdu');
  });
});
