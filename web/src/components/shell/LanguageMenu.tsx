'use client';

// Client Component: each language link is built from the current URL
// (usePathname), and the menu opens and closes in the browser.

import { CheckIcon, TranslateIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import type { Locale } from '@/i18n/config';

import { MenuSection, RailMenu } from './RailItem';

export type LanguageOption = { code: Locale; name: string };

type LanguageMenuProps = {
  lang: Locale;
  label: string;
  languages: LanguageOption[];
};

/** Links to the same URL in each language: /en/search?q=x → /fr/search?q=x. */
function LanguageItems({ lang, languages }: Omit<LanguageMenuProps, 'label'>) {
  const pathname = usePathname();
  // Menu items only mount in the browser, when the menu opens, so reading
  // window.location here is safe and always current. useSearchParams() would
  // instead force a <Suspense> boundary around the whole rail.
  const [query] = useState(() => (typeof window === 'undefined' ? '' : window.location.search));
  const hrefFor = (code: Locale) => pathname.replace(/^\/[^/]+/, `/${code}`) + query;

  return languages.map(({ code, name }) => (
    <DropdownMenuItem key={code} asChild>
      <Link
        href={hrefFor(code)}
        hrefLang={code}
        lang={code}
        aria-current={code === lang ? 'true' : undefined}
      >
        <span className="flex-1">{name}</span>
        {code === lang && <CheckIcon aria-hidden className="size-4" />}
      </Link>
    </DropdownMenuItem>
  ));
}

/** Rail entry (desktop). */
export function LanguageMenu({ side, ...props }: LanguageMenuProps & { side: 'left' | 'right' }) {
  return (
    <RailMenu icon={TranslateIcon} label={props.label} side={side} className="w-44">
      <LanguageItems lang={props.lang} languages={props.languages} />
    </RailMenu>
  );
}

/** Group inside the "More" menu (phones). */
export function LanguageMenuGroup({ lang, label, languages }: LanguageMenuProps) {
  return (
    <MenuSection label={label}>
      <LanguageItems lang={lang} languages={languages} />
    </MenuSection>
  );
}
