'use client';

// Client Component: next-themes' provider holds the theme state in the browser.
//
// next-themes renders an inline <script> that applies the saved theme before
// the first paint. In the server HTML it runs as it should. When React itself
// creates that element in the browser (a page rendered entirely on the
// client, such as the 404 page in development), React warns, because inline
// scripts never run there. Giving it a non-executable type in the browser
// silences the warning without changing anything: the server HTML keeps the
// executable script, and next-themes already marks it
// suppressHydrationWarning, so the different `type` doesn't cause a
// hydration error.

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ReactNode } from 'react';

const scriptProps = typeof window === 'undefined' ? undefined : { type: 'text/plain' };

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    // attribute="class" matches the `dark` class the shadcn tokens use.
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      scriptProps={scriptProps}
    >
      {children}
    </NextThemesProvider>
  );
}
