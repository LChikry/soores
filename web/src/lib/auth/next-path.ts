/**
 * Where to go after signing in: the `next` query parameter when it is a path on this site, the home page otherwise.
 * Browsers read "//evil.example" and "/\evil.example" as other sites, and drop tabs and line breaks from URLs
 * ("/\t/evil.example" becomes "//evil.example"), so backslashes and control characters are refused outright,
 * then the result is parsed the way the browser will and must stay on this origin (open redirect).
 */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || /[\\\u0000-\u001f\u007f]/.test(next)) return fallback;
  const base = 'https://soores.invalid';
  const url = new URL(next, base);
  return url.origin === base ? url.pathname + url.search + url.hash : fallback;
}

/** "/en/sign-in?next=%2Fen%2Fresources%2Fnew": the sign-in page, coming back to `path` afterwards. */
export function signInHref(lang: string, path: string, page: 'sign-in' | 'sign-up' = 'sign-in'): string {
  return `/${lang}/${page}?next=${encodeURIComponent(path)}`;
}
