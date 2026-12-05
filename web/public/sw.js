// Soores service worker. A plain script, not bundled: the browser downloads it from /sw.js and runs it apart
// from the pages. What it does:
//
// 1. Build files (/_next/static/…) and icons: served from a cache once seen. Their names change whenever their
//    content does, so a cached copy is never out of date.
// 2. Pages: fetched from the network, and a copy of each one is kept (the last MAX_PAGES visited). When the network
//    fails, the saved copy is shown; for a page never opened, the localized /{lang}/offline page is.
//    Page HTML holds no personal data: who is signed in is only known in the browser (AccountItem, useMe), and
//    Server Components call the API without the visitor's cookies. Forms (sign-in, sign-up, adding a resource)
//    aren't kept: they need the network anyway.
// 3. Thumbnails, which come from other websites: kept once seen (the last MAX_THUMBNAILS), when the website
//    allows it (CORS). Other thumbnails load as before, without the worker keeping them.
// 4. /api/*: not touched at all. Answers carry the session and must always be fresh.
// 5. Push notifications (Firebase Cloud Messaging, see src/lib/push/push.ts): the notify service sends data-only
//    messages ({title, body, url, tag, lang}); this worker shows them and opens their page on click. Firebase's own
//    worker is not used, so no Firebase code runs here.
//
// Pages opened by clicking a link inside the app don't go through point 2 (Next.js fetches only what changes), so
// components/shell/ServiceWorker.tsx asks the worker to save them (the "save-page" message).
//
// It is registered by components/shell/ServiceWorker.tsx as /sw.js?v=<build>&locales=en,fr,ar. A new build
// changes `v`, so the browser installs this script again and the old build's caches are deleted. Saved pages go
// too: they name the old build's files.

const params = new URL(self.location.href).searchParams;
const VERSION = params.get('v') ?? 'dev';
const LOCALES = (params.get('locales') ?? 'en').split(',');
const DEFAULT_LOCALE = LOCALES[0];

const STATIC_CACHE = `soores-static-${VERSION}`;
const OFFLINE_CACHE = `soores-offline-${VERSION}`;
const PAGES_CACHE = `soores-pages-${VERSION}`;
// Not tied to a build: a thumbnail doesn't change when the app does.
const THUMBNAILS_CACHE = 'soores-thumbnails';

const MAX_PAGES = 50;
const MAX_THUMBNAILS = 200;

const offlinePath = (locale) => `/${locale}/offline`;

/** Build files and icons: content-addressed or rarely changed, safe to serve from the cache. */
function isStaticAsset(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/icon.png' ||
    url.pathname === '/apple-icon.png' ||
    url.pathname === '/manifest.webmanifest'
  );
}

/** Pages worth keeping: any page under a locale, except forms and the offline page. */
function isSavablePage(url) {
  const [locale, ...rest] = url.pathname.split('/').slice(1);
  if (url.origin !== self.location.origin || !LOCALES.includes(locale)) return false;
  return !/^(offline|sign-in|sign-up|resources\/new)(\/|$)/.test(rest.join('/'));
}

/** Stores a response under `key`, keeping only the `max` most recently stored. Cache keys keep insertion order. */
async function putWithLimit(cacheName, key, response, max) {
  const cache = await caches.open(cacheName);
  await cache.delete(key); // so that storing it again moves it to the end
  await cache.put(key, response);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((old) => cache.delete(old)));
}

/** Stores the build files a page's HTML names (styles, scripts, fonts), so that it renders offline. Best effort. */
async function cacheAssetsOf(html) {
  const assets = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) ?? []);
  const staticCache = await caches.open(STATIC_CACHE);
  await Promise.allSettled(
    [...assets].map(async (asset) => {
      if (await staticCache.match(asset)) return;
      const response = await fetch(asset);
      if (response.ok) await staticCache.put(asset, response);
    }),
  );
}

/** Keeps a successful page response, and the files it needs. Redirects and errors aren't kept. */
async function savePage(url, response) {
  if (!response.ok || response.redirected || response.type !== 'basic') return;
  if (!(response.headers.get('Content-Type') ?? '').includes('text/html')) return;
  await putWithLimit(PAGES_CACHE, url, response.clone(), MAX_PAGES);
  await cacheAssetsOf(await response.text());
}

async function precacheOfflinePage(locale) {
  const response = await fetch(offlinePath(locale), { cache: 'reload' });
  if (!response.ok) throw new Error(`${offlinePath(locale)} answered ${response.status}`);
  await (await caches.open(OFFLINE_CACHE)).put(offlinePath(locale), response.clone());
  await cacheAssetsOf(await response.text());
}

self.addEventListener('install', (event) => {
  // If an offline page fails to download, installation fails and the previous worker (if any) stays. The page
  // registers the worker again on its next load.
  event.waitUntil(Promise.all(LOCALES.map(precacheOfflinePage)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, OFFLINE_CACHE, PAGES_CACHE, THUMBNAILS_CACHE]);
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith('soores-') && !keep.has(name)).map((name) => caches.delete(name)));
      // Lets the browser start each page request while the worker is still starting up, instead of after.
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })(),
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
    return response;
  } catch {
    // Offline and never saved. A network error, as without the worker, rather than an uncaught rejection.
    return Response.error();
  }
}

/**
 * The offline page's language: the one in the URL, else (for "/", where an installed app opens) the first of the
 * browser's languages we have, as proxy.ts would have chosen online.
 */
function offlineLocale(url) {
  const first = new URL(url).pathname.split('/')[1];
  if (LOCALES.includes(first)) return first;
  const preferred = (self.navigator.languages ?? []).map((tag) => tag.toLowerCase().split('-')[0]);
  return preferred.find((language) => LOCALES.includes(language)) ?? DEFAULT_LOCALE;
}

async function networkThenSavedPage(event) {
  const { request } = event;
  try {
    // Started by the browser in parallel with the worker's start-up (navigation preload), when available.
    const response = (await event.preloadResponse) ?? (await fetch(request));
    if (isSavablePage(new URL(request.url))) event.waitUntil(savePage(request.url, response.clone()));
    return response;
  } catch {
    // ignoreVary: Next.js answers vary on headers (RSC, router state) that a page load never sends anyway.
    const saved = await (await caches.open(PAGES_CACHE)).match(request.url, { ignoreVary: true });
    if (saved) return saved;
    const offline = await caches.open(OFFLINE_CACHE);
    const locale = offlineLocale(request.url);
    const page = (await offline.match(offlinePath(locale))) ?? (await offline.match(offlinePath(DEFAULT_LOCALE)));
    return page ?? new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

// Websites that refused a CORS request: their thumbnails load as before, and the worker stops asking.
const noCorsHosts = new Set();

async function thumbnail(request) {
  const cache = await caches.open(THUMBNAILS_CACHE);
  const saved = await cache.match(request.url);
  if (saved) return saved;

  const host = new URL(request.url).host;
  let corsFailed = false;
  if (!noCorsHosts.has(host)) {
    try {
      // A CORS copy can be stored for real; the <img>'s own request would give an opaque one, which browsers
      // count as several megabytes of storage each. No cookies, no referrer, like the <img> itself.
      const response = await fetch(request.url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (response.ok) await putWithLimit(THUMBNAILS_CACHE, request.url, response.clone(), MAX_THUMBNAILS);
      return response;
    } catch {
      corsFailed = true; // refused by CORS, or offline: the ordinary request below tells which
    }
  }
  try {
    const response = await fetch(request);
    if (corsFailed) noCorsHosts.add(host);
    return response;
  } catch {
    // Offline and never saved: the <img> fails as it would without the worker, and shows the placeholder art.
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    if (request.destination === 'image' && url.protocol === 'https:') event.respondWith(thumbnail(request));
    return;
  }
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkThenSavedPage(event));
  } else if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  }
  // Anything else (RSC payloads for client navigations, …) goes to the network as if there were no worker.
});

// From components/shell/ServiceWorker.tsx, after a navigation inside the app: fetch the page's HTML and keep it.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'save-page' || typeof event.data.url !== 'string') return;
  const url = new URL(event.data.url, self.location.origin);
  url.hash = '';
  if (!isSavablePage(url)) return;
  event.waitUntil(
    fetch(url.href, { credentials: 'same-origin', headers: { Accept: 'text/html' } })
      .then((response) => savePage(url.href, response))
      .catch(() => {}), // offline, or the server is down: nothing to save
  );
});

// A push from the notify service. FCM wraps the message: {"data": {...}, "from": ..., "fcmMessageId": ...}. Every
// push must show a notification (browsers revoke the permission of sites whose pushes stay silent).
self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    // Not JSON: show the generic notification below.
  }
  const data = message.data ?? message.notification ?? {};
  const lang = LOCALES.includes(data.lang) ? data.lang : DEFAULT_LOCALE;
  event.waitUntil(
    self.registration.showNotification(data.title || 'Soores', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      // The same tag replaces the older notification (a comment edited, an item announced twice) instead of stacking.
      tag: data.tag || undefined,
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      data: { url: typeof data.url === 'string' ? data.url : `/${lang}` },
    }),
  );
});

// Opens the notification's page: in a Soores window already open if there is one, otherwise in a new one. Only pages
// of this site, whatever a message says.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? '/', self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        try {
          await open.navigate(url.href);
          return;
        } catch {
          // A window this worker doesn't control can't be navigated: open the page in a new one.
        }
      }
      await self.clients.openWindow(url.href);
    })(),
  );
});
