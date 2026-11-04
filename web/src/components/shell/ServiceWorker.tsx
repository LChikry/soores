'use client';

// Client Component with no output: registers the service worker (public/sw.js) once the page has loaded.
//
// Production builds only. In `next dev` files change on every save and a worker would serve stale ones, so
// development instead removes any worker a local `next start` left behind on the same address.

import { useEffect } from 'react';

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
        // The site works the same without it, only without the offline page.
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
