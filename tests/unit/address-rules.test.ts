import { existsSync, readFileSync } from 'node:fs';
import { getRewrittenUrl, unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';
import { describe, expect, it } from 'vitest';
import { getAddressRules } from '@/i18n/address-rules';

const nextConfig = { rewrites: async () => ({ beforeFiles: getAddressRules(), afterFiles: [], fallback: [] }) };

async function open(path: string, language?: string) {
  const response = await unstable_getResponseFromNextConfig({ url: `https://masjid.test${path}`, nextConfig, cookies: language ? { NEXT_LOCALE: language } : {} });
  const target = getRewrittenUrl(response);
  if (!target) return path;
  const { pathname, search } = new URL(target);
  return pathname + search;
}

describe('which stored page an address opens', () => {
  it('uses English until a visitor chooses Urdu', async () => {
    expect(await open('/')).toBe('/en');
    expect(await open('/', 'ur')).toBe('/ur');
    expect(await open('/shop')).toBe('/en/shop');
    expect(await open('/shop', 'ur')).toBe('/ur/shop');
    expect(await open('/shop', 'xx')).toBe('/en/shop');
  });

  it('leaves an address with a language as it is', async () => {
    expect(await open('/ur/gallery', 'en')).toBe('/ur/gallery');
    expect(await open('/en', 'ur')).toBe('/en');
    expect(await open('/urdu')).toBe('/en/urdu');
  });

  it('keeps the language of the admin panel apart from the public pages', async () => {
    expect(await open('/admin', 'ur')).toBe('/en/admin');
    expect(await open('/admin/users', 'ur')).toBe('/en/admin/users');
    expect(await open('/ur/admin/users')).toBe('/ur/admin/users');
    expect(await open('/administration', 'ur')).toBe('/ur/administration');
  });

  it('only leaves the stored page when a real filter is chosen', async () => {
    expect(await open('/shop?month=7&year=2026')).toBe('/en/filtered/shop?month=7&year=2026');
    expect(await open('/shop?year=2026', 'ur')).toBe('/ur/filtered/shop?year=2026');
    expect(await open('/ur/fitrah?view=zakat', 'en')).toBe('/ur/filtered/fitrah?view=zakat');
    expect(await open('/income?view=zakat')).toBe('/en/income?view=zakat');
    expect(await open('/shop?utm_source=whatsapp')).toBe('/en/shop?utm_source=whatsapp');
    expect(await open('/shop?month=')).toBe('/en/shop?month=');
  });

  it('never touches files and the API', async () => {
    for (const path of ['/api/public/settings', '/_next/static/a', '/_next/image', '/sw.js', '/icon', '/fonts/readex-pro-1.woff2', '/robots.txt']) expect(await open(path, 'ur')).toBe(path);
  });
});

describe('where the site runs', () => {
  it('has no program in front of the stored pages, and runs in Mumbai', () => {
    expect(existsSync('src/middleware.ts') || existsSync('middleware.ts')).toBe(false);
    expect(JSON.parse(readFileSync('vercel.json', 'utf8')).regions).toEqual(['bom1']);
  });
});
