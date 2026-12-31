import { installTools } from './page-tools.mjs';

const PAGES = ['', '/income', '/expense', '/shop', '/donations', '/ramadan', '/fitrah', '/projects', '/gallery', '/offline', '/no-such-page'];
const WIDTHS = [320, 360, 390, 446, 1280];
const ADMIN_WIDTHS = [390, 1280];
const ADMIN_PAGES = ['', '/announcements', '/projects', '/gallery', '/shops', '/donations-records', '/expense-records', '/income-records', '/staff', '/settings', '/notifications', '/donate-accounts', '/home-content', '/history'];
/** The login of scripts/dev-memory.ts, which exists only in a temporary database. */
const LOGIN = { email: 'admin@example.test', password: 'local-sample-only' };

let session;
async function signIn(browser, origin) {
  const context = await browser.newContext();
  const answer = await context.request.post(`${origin}/api/auth/login`, { data: LOGIN, headers: { origin } });
  session = answer.ok() ? await context.storageState() : undefined;
  await context.close();
  if (!session) console.log('The admin panel is left out: this address does not know the sample login.');
}

export async function listVisits(browser, origin) {
  await signIn(browser, origin);
  const visits = [];
  for (const locale of ['/en', '/ur']) {
    for (const width of WIDTHS) {
      for (const page of PAGES) visits.push({ path: locale + page, width });
      for (const scene of ['menu', 'popup', 'notice', 'reminders']) if (scene !== 'menu' || width < 1280) visits.push({ path: locale, width, scene });
    }
    if (!session) continue;
    const base = locale === '/en' ? '' : locale;
    for (const width of ADMIN_WIDTHS) {
      for (const page of ADMIN_PAGES) visits.push({ path: `${base}/admin${page}`, width, isAdmin: true });
      for (const page of ['/announcements', '/projects']) for (const scene of ['details', 'edit']) visits.push({ path: `${base}/admin${page}`, width, isAdmin: true, scene });
    }
  }
  return visits;
}

/** Opens the part of the page to look at and returns its selector. */
const SCENES = {
  menu: async (page) => { await page.locator('header summary').click(); return 'header'; },
  popup: async (page) => { await page.locator('dialog[open]').waitFor(); return 'dialog[open]'; },
  notice: async (page) => { await page.locator('dialog[open] .notice').waitFor(); return 'dialog[open]'; },
  reminders: async (page) => { await page.locator('main section button:not([data-prayer])').first().click(); await page.locator('dialog[open]').waitFor(); return 'dialog[open]'; },
  details: async (page) => { await page.locator('tbody tr').first().getByRole('button').first().click(); await page.locator('[role=dialog]').waitFor(); return '[role=dialog]'; },
  edit: async (page) => { await page.locator('tbody tr').first().getByRole('button', { name: /^(Edit|ترمیم)/ }).click(); await page.locator('[role=dialog] form').waitFor(); return '[role=dialog]'; }
};

/** Everything a visitor has already closed, except what the scene is about. */
async function closeAnnouncements(page, origin, scene) {
  const html = await (await page.request.get(`${origin}/en`)).text();
  const ids = [...new Set(html.match(/(?<=\\"id\\":\\")[a-f0-9]{24}(?=\\",\\"style)/g) ?? [])];
  const styles = Object.fromEntries([...html.matchAll(/\\"id\\":\\"([a-f0-9]{24})\\",\\"style\\":\\"(\w+)/g)].map(([, id, style]) => [id, style]));
  const wanted = { popup: 'Popup', notice: 'Important' }[scene];
  const seen = ids.filter((id) => styles[id] !== 'Banner' && styles[id] !== wanted);
  await page.addInitScript((list) => localStorage.setItem('seen-announcements', JSON.stringify(list)), seen);
}

export async function openVisit(browser, origin, { path, width, scene, isAdmin }, deviceScaleFactor, tallest) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor, storageState: isAdmin ? session : undefined, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  if (!isAdmin) await closeAnnouncements(page, origin, scene);
  await page.goto(origin + path, { waitUntil: 'networkidle' });
  const root = scene ? await SCENES[scene](page) : undefined;
  // A tall window shows long pages and dialogs in few pictures.
  const length = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height: root ? 3000 : Math.max(900, Math.min(length, tallest)) });
  await page.evaluate(async () => {
    // Everything that waits for being seen must have been seen.
    for (let top = 0; top < document.documentElement.scrollHeight; top += 800) { window.scrollTo({ top, behavior: 'instant' }); await new Promise((next) => setTimeout(next, 40)); }
    await document.fonts.ready;
  });
  await page.waitForTimeout(scene ? 700 : 900);
  await page.evaluate(installTools);
  return { page, root, close: () => context.close() };
}
