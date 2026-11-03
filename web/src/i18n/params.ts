import { notFound } from 'next/navigation';
import { lang } from 'next/root-params';

import { hasLocale, type Locale } from './config';

/** Reads the `[lang]` route segment. Anything that isn't a supported locale is a 404. */
export async function getLocale(params: Promise<{ lang: string }>): Promise<Locale> {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return lang;
}

/**
 * The same, without `params`. Awaiting a page's `params` also reads its other
 * dynamic segments (`[id]`), which aren't known before the request, so the
 * page couldn't be part of the prerendered shell. `lang` alone is a root
 * parameter, known at build time (next/root-params).
 */
export async function getRootLocale(): Promise<Locale> {
  const value = await lang();
  if (!hasLocale(value)) notFound();
  return value;
}
