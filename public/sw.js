/*
 * Runs in the visitor's browser, also when the site is closed.
 * It shows notifications and keeps one page for when there is no connection: no
 * admin page, no records and no API answer is ever stored here.
 * The address it is loaded from carries the version and the language.
 */
const settings = new URL(self.location.href).searchParams;
const LANGUAGE = settings.get('language') === 'ur' ? 'ur' : 'en';
const CACHE = `offline-${settings.get('version')}-${LANGUAGE}`;
const OFFLINE_PAGE = `/${LANGUAGE}/offline`;

async function storeOfflinePage() {
  const cache = await caches.open(CACHE);
  const response = await fetch(OFFLINE_PAGE, { cache: 'reload', credentials: 'omit' });
  if (!response.ok) throw new Error(`Offline page: ${response.status}`);
  const html = await response.clone().text();
  // The page needs its own styles, scripts and letters.
  const files = new Set(html.match(/\/(?:_next\/static|fonts)\/[^"'\\\s?]+/g));
  await Promise.all([...files].map(async (file) => {
    const answer = await fetch(file);
    if (!answer.ok) return;
    await cache.put(file, answer.clone());
  }));
  await cache.put(OFFLINE_PAGE, response);
}

self.addEventListener('install', (event) => {
  // No skipWaiting: replacing a running copy at once (new version, other language) could leave a page
  // that was just being opened without any answer. The new copy starts when the site is opened next time.
  event.waitUntil(storeOfflinePage());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('offline-') && name !== CACHE).map((name) => caches.delete(name)));
    // Pages start loading without waiting for this file to wake up.
    await self.registration.navigationPreload?.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/^\/(?:(?:en|ur)\/)?(?:admin|api)(?:\/|$)/.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return (await event.preloadResponse) || (await fetch(request));
      } catch (error) {
        const offline = await caches.match(OFFLINE_PAGE);
        if (offline) return offline;
        throw error;
      }
    })());
  } else if (/^\/(?:_next\/static|fonts)\//.test(url.pathname)) {
    event.respondWith(fetch(request).catch(async (error) => {
      const stored = await caches.match(url.pathname);
      if (stored) return stored;
      throw error;
    }));
  }
});

/** Opens only pages of this site. */
const readPage = (address) => {
  try {
    const url = new URL(address || '/', self.location.origin);
    return url.origin === self.location.origin ? url.href : self.location.origin;
  } catch {
    return self.location.origin;
  }
};

/** Titles and texts are typed by people: their letters say in which direction they run, not the language of the site. */
function readLanguage(text, otherwise) {
  const urdu = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const latin = (text.match(/[a-z]/gi) || []).length;
  return urdu || latin ? (urdu >= latin ? 'ur' : 'en') : otherwise;
}

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // Shown without details below: a browser takes the permission away if nothing appears.
  }
  const language = readLanguage(`${message.title || ''} ${message.body || ''}`, message.language || LANGUAGE);
  event.waitUntil(self.registration.showNotification(message.title || 'Jamia Masjid Noorani', {
    body: message.body || '',
    tag: message.tag,
    renotify: Boolean(message.tag),
    lang: language,
    dir: language === 'ur' ? 'rtl' : 'ltr',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    data: { url: readPage(message.url) }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = readPage(event.notification.data?.url);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window' });
    const open = windows.find((client) => client.url === url);
    return open ? open.focus() : self.clients.openWindow(url);
  })());
});

// Browsers sometimes replace the address messages are sent to.
self.addEventListener('pushsubscriptionchange', (event) => {
  if (!event.oldSubscription) return;
  event.waitUntil((async () => {
    const renewed = event.newSubscription || await self.registration.pushManager.subscribe(event.oldSubscription.options);
    const { endpoint, keys } = renewed.toJSON();
    await fetch('/api/public/push', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint, keys, replaces: event.oldSubscription.endpoint })
    });
  })());
});
