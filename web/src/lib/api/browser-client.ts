// The generated default client, set up for the browser: relative URLs (through the /api rewrite, so the session
// cookie is first-party) and Spring's CSRF protection. Imported once, by Providers.

import { client } from './generated/client.gen';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** The XSRF-TOKEN cookie Spring sets on any API response (Spring Security's SPA CSRF setup). */
function readCsrfCookie(): string | undefined {
  return document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
    ?.slice('XSRF-TOKEN='.length);
}

// Changes (sign in, sign out, publish) must echo the cookie in a header: another site can make the browser send
// our cookies, but can't read them to copy one into a header.
client.interceptors.request.use(async (request) => {
  if (SAFE_METHODS.has(request.method)) return request;
  let token = readCsrfCookie();
  if (!token) {
    // A first visit that went straight to a form: any API response hands out the cookie.
    await fetch('/api/v1/users/me', { credentials: 'same-origin' });
    token = readCsrfCookie();
  }
  if (token) request.headers.set('X-XSRF-TOKEN', decodeURIComponent(token));
  return request;
});

export { client };
