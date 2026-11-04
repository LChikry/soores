import { match } from '@formatjs/intl-localematcher';
import Negotiator from 'negotiator';
import { NextResponse, type NextRequest } from 'next/server';

import { defaultLocale, locales } from '@/i18n/config';

// Runs before routing. Pages never read headers themselves (so their HTML is
// the same for everyone and can be cached by the CDN); only this redirect
// looks at Accept-Language.

function getPreferredLocale(request: NextRequest): string {
  const headers = { 'accept-language': request.headers.get('accept-language') ?? '' };
  const languages = new Negotiator({ headers }).languages();
  try {
    return match(languages, locales, defaultLocale);
  } catch {
    // match() throws on malformed tags such as "*" or "en_US".
    return defaultLocale;
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (hasLocale) return;

  const url = request.nextUrl.clone();
  url.pathname = `/${getPreferredLocale(request)}${pathname === '/' ? '' : pathname}`;
  const response = NextResponse.redirect(url);
  // The target depends on Accept-Language: tell caches not to share one answer.
  response.headers.set('Vary', 'Accept-Language');
  return response;
}

export const config = {
  // Skip Next.js internals, the API (forwarded to Spring by the rewrite in
  // next.config.ts, which runs after this proxy) and any path with a file
  // extension (favicon.ico, robots.txt, images in public/).
  matcher: ['/((?!_next/|api/|.*\\..*).*)'],
};
