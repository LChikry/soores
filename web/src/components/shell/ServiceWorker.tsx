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
      // Offline (a saved page opened without a connection, or DevTools' Offline switch), the browser can't download
      // a new build's script and reports "An unknown error occurred when fetching the script". The worker already
      // installed keeps serving saved pages meanwhile, so registering waits for the connection to come back.
      if (!navigator.onLine) {
        window.addEventListener('online', register, { once: true });
        return;
      }
      navigator.serviceWorker.register(`/sw.js?${query}`, { scope: '/' }).catch((error: unknown) => {
        // The site works the same without it, only not offline.
        console.warn('Service worker registration failed', error);
      });
    };

    // After the load event, so the worker's downloads don't compete with the first page's.
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
    return () => {
      window.removeEventListener('load', register);
      window.removeEventListener('online', register);
    };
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

  // A worker taking over starts with no saved pages: on a first visit, and after each new build (its worker deletes
  // the previous build's pages). It is asked to keep the page on screen, which no navigation will bring it.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const { serviceWorker } = navigator;
    const onControllerChange = () => savePage(serviceWorker.controller);
    serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    // The first page was loaded by the browser: the worker kept it already, if it was running.
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    savePage(navigator.serviceWorker.controller);
  }, [pathname, search]);

  return null;
}
