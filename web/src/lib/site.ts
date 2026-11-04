/** Public origin, used to make absolute URLs in metadata (canonical, Open Graph, hreflang). */
export const SITE_URL = 'https://soores.com';

/**
 * The page background (--background in globals.css) as plain hex, for the places that can't read CSS: the
 * browser toolbar (theme-color) and the installed app's splash screen (web app manifest).
 */
export const BACKGROUND_COLOR = { light: '#ffffff', dark: '#0a0a0a' } as const;
