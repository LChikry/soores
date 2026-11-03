/**
 * Where to go after signing in: the `next` query parameter when it is a path on this site, the home page otherwise.
 * "//evil.example" and "/\evil.example" are URLs to another site in browsers, so they are refused (open redirect).
 */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}

/** "/en/sign-in?next=%2Fen%2Fresources%2Fnew": the sign-in page, coming back to `path` afterwards. */
export function signInHref(lang: string, path: string, page: 'sign-in' | 'sign-up' = 'sign-in'): string {
  return `/${lang}/${page}?next=${encodeURIComponent(path)}`;
}
