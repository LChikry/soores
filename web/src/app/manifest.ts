import type { MetadataRoute } from 'next';

import en from '@/i18n/messages/en.json';
import { BACKGROUND_COLOR } from '@/lib/site';

// The web app manifest, served at /manifest.webmanifest: what a browser needs to install Soores as an app
// (name, icons, colours, where it opens). Next.js links it from every page's <head>.
//
// One manifest for every language. The name is the same everywhere; the description is English because a
// manifest has one. start_url is "/", so an installed app opens in the visitor's language: proxy.ts redirects it
// from Accept-Language, like any other visit.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: en.app.name,
    short_name: en.app.name,
    description: en.app.description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    // Shown behind the icon while the app starts (it cannot follow the chosen theme): the light theme's colours.
    background_color: BACKGROUND_COLOR.light,
    theme_color: BACKGROUND_COLOR.light,
    categories: ['education'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
