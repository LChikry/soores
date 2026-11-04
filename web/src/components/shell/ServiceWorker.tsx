'use client';

// Client Components with no output: one registers the service worker (public/sw.js) once the page has loaded, the
// other asks it to keep each page opened through a link inside the app, for offline reading.
//
// Production builds only. In `next dev` files change on every save and a worker would serve stale ones, so
// development instead removes any worker a local `next start` left behind on the same address.

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { locales } from '@/i18n/config';

export function ServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    if (process.env.NODE_ENV !== 'production') {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())));
      return;
    }

    // The build version makes the URL change on every deploy, which makes the browser install the new worker.
    const query = new URLSearchParams({ v: process.env.SOORES_BUILD_VERSION ?? 'dev', locales: locales.join(',') });
    const register = () => {
      navigator.serviceWorker.register(`/sw.js?${query}`, { scope: '/' }).catch((error: unknown) => {
        // The site works the same without it, only not offline.
        console.warn('Service worker registration failed', error);
      });
    };

    // After the load event, so the worker's downloads don't compete with the first page's.
    if (document.readyState === 'complete') register();
    else {
      window.addEventListener('load', register, { once: true });
      return () => window.removeEventListener('load', register);
    }
  }, []);

  return null;
}

function savePage(worker: ServiceWorker | null | undefined) {
  worker?.postMessage({ type: 'save-page', url: window.location.href });
}

/**
 * The worker keeps the pages the browser loads, but a link inside the app makes Next.js fetch only what changes,
 * which the worker can't keep as a page. So after each such navigation, this asks the worker to fetch the page and
 * keep it. Uses the search params, so it must sit inside <Suspense> (they aren't known when the shell is prerendered).
 */
export function SaveVisitedPages() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const { serviceWorker } = navigator;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      // This page was loaded by the browser. The worker kept it if it was already running; on a first visit it
      // starts afterwards, so it is asked once it takes over.
      if (serviceWorker.controller) return;
      const onControllerChange = () => savePage(serviceWorker.controller);
      serviceWorker.addEventListener('controllerchange', onControllerChange, { once: true });
      return () => serviceWorker.removeEventListener('controllerchange', onControllerChange);
    }

    savePage(serviceWorker.controller);
  }, [pathname, search]);

  return null;
}
