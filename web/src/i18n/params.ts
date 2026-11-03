import { notFound } from 'next/navigation';

import { hasLocale, type Locale } from './config';

/** Reads the `[lang]` route segment. Anything that isn't a supported locale is a 404. */
export async function getLocale(params: Promise<{ lang: string }>): Promise<Locale> {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return lang;
}
