/**
 * Measures a real deployment from the computer it runs on. See docs/speed.md.
 *   node scripts/measure-site.mjs https://the-address
 * A protected preview also needs VERCEL_AUTOMATION_BYPASS_SECRET in the environment; it is only sent to that address.
 */
const [origin, rounds = '10'] = process.argv.slice(2);
if (!origin) throw new Error('Usage: node scripts/measure-site.mjs https://the-address [rounds]');

// The first one is a plain file: only the way to the host and its protection, none of our work. Compare the others with it.
const ADDRESSES = ['/icons/apple-touch-icon.png', '/en', '/ur', '/ur/shop', '/shop', '/ur/gallery', '/shop?month=0&year=0', '/api/public/settings'];
const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const headers = { cookie: 'NEXT_LOCALE=ur', ...(secret ? { 'x-vercel-protection-bypass': secret } : {}) };
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

const table = [];
for (const path of ADDRESSES) {
  const times = [];
  let last;
  // The first visit also opens the connection and is left out.
  for (let round = 0; round <= Number(rounds); round++) {
    const start = performance.now();
    last = await fetch(new URL(path, origin), { headers, redirect: 'manual' });
    if (round) times.push(performance.now() - start);
    await last.arrayBuffer();
  }
  table.push({
    address: path,
    status: last.status,
    'middle ms': Math.round(middle(times)),
    'slowest ms': Math.round(Math.max(...times)),
    cache: last.headers.get('x-vercel-cache') ?? last.headers.get('x-nextjs-cache') ?? '-',
    way: (last.headers.get('x-vercel-id') ?? '-').split('::').slice(0, -1).join(' > ')
  });
}
console.table(table);
if (table.some(({ status }) => status === 302 || status === 401)) console.log('The preview is protected: set VERCEL_AUTOMATION_BYPASS_SECRET, or use the browser way in docs/speed.md.');
