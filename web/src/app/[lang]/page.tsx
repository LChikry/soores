import type { Metadata } from 'next';

import { ContentFeed } from '@/components/content/ContentFeed';
import { pickCardMessages } from '@/components/content/messages';
import { locales } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocale } from '@/i18n/params';
import { getContentsPage } from '@/lib/api/contents';

// Explore: fully prerendered at build time, once per locale. It reads no
// searchParams, cookies or headers, so its HTML is the same for every visitor
// and a CDN can cache it. Its first page refreshes through the cache in
// getContentsPage() ('use cache' + cacheLife('minutes')); ContentFeed loads the
// next pages in the browser.

/** Open Graph wants language_TERRITORY: "en" → "en_US", "fr" → "fr_FR", "ar" → "ar_EG". */
function toOpenGraphLocale(locale: string): string {
  const { language, region } = new Intl.Locale(locale).maximize();
  return region ? `${language}_${region}` : language;
}

export async function generateMetadata({ params }: PageProps<'/[lang]'>): Promise<Metadata> {
  const lang = await getLocale(params);
  const dict = await getDictionary(lang);
  const title = `${dict.nav.explore} · ${dict.app.name}`;

  return {
    // Spelled out: the layout's title template only applies to pages in
    // nested folders, not to this page, which shares the layout's segment.
    title,
    description: dict.app.description,
    alternates: {
      canonical: `/${lang}`,
      languages: {
        ...Object.fromEntries(locales.map((locale) => [locale, `/${locale}`])),
        'x-default': '/',
      },
    },
    openGraph: {
      type: 'website',
      siteName: dict.app.name,
      title,
      description: dict.app.description,
      url: `/${lang}`,
      locale: toOpenGraphLocale(lang),
      alternateLocale: locales.filter((locale) => locale !== lang).map(toOpenGraphLocale),
    },
  };
}

export default async function ExplorePage({ params }: PageProps<'/[lang]'>) {
  const lang = await getLocale(params);

  const [dict, firstPage] = await Promise.all([getDictionary(lang), getContentsPage()]);

  return (
    <div className="mx-auto max-w-[2000px]">
      <h1 className="sr-only">{dict.explore.heading}</h1>
      <ContentFeed initialPage={firstPage} lang={lang} dict={pickCardMessages(dict)} />
    </div>
  );
}
