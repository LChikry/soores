import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans, IBM_Plex_Sans_Arabic, IBM_Plex_Serif } from 'next/font/google';
import { Suspense } from 'react';
import { NavRail, NavRailView } from '@/components/shell/NavRail';
import { Providers } from '@/components/shell/Providers';
import { PushRefresh } from '@/components/notifications/PushRefresh';
import { SaveVisitedPages, ServiceWorker } from '@/components/shell/ServiceWorker';
import { ThemeProvider } from '@/components/shell/ThemeProvider';
import { TopBar } from '@/components/shell/TopBar';
import { DirectionProvider } from '@/components/ui/direction';
import { TooltipProvider } from '@/components/ui/tooltip';
import { getDirection, getLanguageName, locales } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocale } from '@/i18n/params';
import { BACKGROUND_COLOR, SITE_URL } from '@/lib/site';

import '../globals.css';

// Fonts are downloaded at build time and served from this app (no request to
// Google at runtime). Each exposes a CSS variable used by globals.css.
const plexSans = IBM_Plex_Sans({
  // `subsets` only chooses what is preloaded; every subset stays available
  // on demand. Latin covers English and French (é, ç, œ, « »).
  subsets: ['latin'],
  variable: '--font-plex-sans',
});
const plexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600'],
  variable: '--font-plex-arabic',
  // Not preloaded: English and French pages only need it for Arabic titles.
  preload: false,
});
const plexSerif = IBM_Plex_Serif({
  subsets: ['latin'],
  weight: '600',
  variable: '--font-plex-serif',
});

// This is the root layout (there is no app/layout.tsx): it owns <html>, and
// its `lang` segment is prerendered once per locale at build time.
export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

// LayoutProps / PageProps are global types that Next.js generates from the
// folder structure (`next typegen`, dev or build): no import needed.
export async function generateMetadata({ params }: LayoutProps<'/[lang]'>): Promise<Metadata> {
  const dict = await getDictionary(await getLocale(params));

  return {
    metadataBase: new URL(SITE_URL),
    title: { default: dict.app.name, template: `%s · ${dict.app.name}` },
    description: dict.app.description,
    applicationName: dict.app.name,
    // iOS reads these instead of the manifest: opened from the Home Screen, the app gets its own window
    // (no Safari toolbar) and this title under its icon.
    appleWebApp: { capable: true, title: dict.app.name, statusBarStyle: 'default' },
  };
}

// The browser's toolbar (and an installed app's title bar) takes the page background: --background in
// globals.css, light and dark. It follows the system theme; a theme picked in the app menu can't reach it.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: BACKGROUND_COLOR.light },
    { media: '(prefers-color-scheme: dark)', color: BACKGROUND_COLOR.dark },
  ],
};

export default async function LangLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const lang = await getLocale(params);
  const dict = await getDictionary(lang);
  const dir = getDirection(lang);
  const languages = locales.map((code) => ({ code, name: getLanguageName(code) }));
  const railProps = { lang, labels: dict.nav, themeLabels: dict.theme, helpLabels: dict.help, installLabels: dict.install, languages };

  return (
    // suppressHydrationWarning: next-themes adds the `dark` class to <html>
    // before React hydrates, so the server and browser attributes differ on
    // purpose. It only silences this one element, not its children.
    <html
      lang={lang}
      dir={dir}
      suppressHydrationWarning
      className={`${plexSans.variable} ${plexSansArabic.variable} ${plexSerif.variable} antialiased`}
    >
      <body className="min-h-dvh">
        <ServiceWorker />
        <Suspense fallback={null}>
          <SaveVisitedPages />
        </Suspense>
        {/* next-themes injects a tiny script that applies the saved theme
            before the first paint, so the wrong theme never flashes. */}
        <ThemeProvider>
          <Providers errorMessages={dict.error}>
          {/* Radix primitives (menus, tooltips) read the direction from here. */}
          <DirectionProvider dir={dir}>
            <TooltipProvider>
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-md focus:ring-2 focus:ring-ring"
              >
                {dict.app.skipToContent}
              </a>
              <PushRefresh lang={lang} />
              <TopBar lang={lang} dict={dict} />
              <Suspense fallback={<NavRailView {...railProps} pathname={null} />}>
                <NavRail {...railProps} />
              </Suspense>
              {/* Room for the rail on the start side (desktop) or the bottom bar (phones). */}
              <main id="main" tabIndex={-1} className="px-4 pt-4 pb-24 outline-none md:ps-24 md:pe-6 md:pt-6 md:pb-10">
                {children}
              </main>
            </TooltipProvider>
          </DirectionProvider>
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
