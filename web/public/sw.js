// Soores service worker. A plain script, not bundled: the browser downloads it from /sw.js and runs it apart
// from the pages. It does three things, and nothing else:
//
// 1. Build files (/_next/static/…) and icons: served from a cache once seen. Their names change whenever their
//    content does, so a cached copy is never out of date.
// 2. Pages: always fetched from the network. When the network fails, the localized /{lang}/offline page is
//    shown instead of the browser's error page. Pages are never cached: they may hold the signed-in user's data.
// 3. /api/*: not touched at all. Answers carry the session and must always be fresh.
//
// It is registered by components/shell/ServiceWorker.tsx as /sw.js?v=<build>&locales=en,fr,ar. A new build
// changes `v`, so the browser installs this script again and the old build's caches are deleted.

const params = new URL(self.location.href).searchParams;
const VERSION = params.get('v') ?? 'dev';
const LOCALES = (params.get('locales') ?? 'en').split(',');
const DEFAULT_LOCALE = LOCALES[0];

const STATIC_CACHE = `soores-static-${VERSION}`;
const OFFLINE_CACHE = `soores-offline-${VERSION}`;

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

/** Stores one offline page, and the build files its HTML names (styles, scripts, fonts), so it renders offline. */
async function precacheOfflinePage(locale) {
  const response = await fetch(offlinePath(locale), { cache: 'reload' });
  if (!response.ok) throw new Error(`${offlinePath(locale)} answered ${response.status}`);
  await (await caches.open(OFFLINE_CACHE)).put(offlinePath(locale), response.clone());

  const html = await response.text();
  const assets = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) ?? []);
  const staticCache = await caches.open(STATIC_CACHE);
  // Best effort: a file that fails now is cached the next time a page uses it, and must not block installation.
  await Promise.allSettled(
    [...assets].map(async (asset) => {
      if (await staticCache.match(asset)) return;
      const assetResponse = await fetch(asset);
      if (assetResponse.ok) await staticCache.put(asset, assetResponse);
    }),
  );
}

self.addEventListener('install', (event) => {
  // If an offline page fails to download, installation fails and the previous worker (if any) stays. The page
  // registers the worker again on its next load.
  event.waitUntil(Promise.all(LOCALES.map(precacheOfflinePage)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, OFFLINE_CACHE]);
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
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
  return response;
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

async function networkOrOfflinePage(event) {
  try {
    // Started by the browser in parallel with the worker's start-up (navigation preload), when available.
    return (await event.preloadResponse) ?? (await fetch(event.request));
  } catch {
    const locale = offlineLocale(event.request.url);
    const cache = await caches.open(OFFLINE_CACHE);
    const page = (await cache.match(offlinePath(locale))) ?? (await cache.match(offlinePath(DEFAULT_LOCALE)));
    return page ?? new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkOrOfflinePage(event));
  } else if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  }
  // Anything else (RSC payloads for client navigations, …) goes to the network as if there were no worker.
});
