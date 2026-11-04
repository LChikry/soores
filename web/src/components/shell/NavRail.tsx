'use client';

// Client Component: it needs usePathname() to know which item is selected.
// On routes whose URL isn't known when the shell is prerendered (an unknown
// /resources/{id}), usePathname() can't answer yet, so the layout shows
// NavRailView with nothing selected as the Suspense fallback.
//
// One <nav> serves both layouts: a column on the start side from 768 px up,
// and a bottom bar on phones, where Language, Theme and Help move into "More".
// "More" lists them as labelled groups in one menu: nested submenus don't fit
// beside each other on a 320 px screen. "Install" joins them where the browser
// can install the site as an app.

import { ChartBarIcon, CompassIcon, DotsThreeIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';

import { useDirection } from '@/components/ui/direction';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';

import { AccountItem } from './AccountItem';
import { HelpMenu, HelpMenuGroup } from './HelpMenu';
import { InstallMenuItem, InstallRailItem, useInstaller } from './InstallItem';
import { LanguageMenu, LanguageMenuGroup, type LanguageOption } from './LanguageMenu';
import { railItemClassName, RailItemContent } from './RailItem';
import { ThemeMenu, ThemeMenuGroup } from './ThemeMenu';

type NavRailProps = {
  lang: Locale;
  labels: Messages['nav'];
  themeLabels: Messages['theme'];
  helpLabels: Messages['help'];
  installLabels: Messages['install'];
  languages: LanguageOption[];
};

export function NavRail(props: NavRailProps) {
  return <NavRailView {...props} pathname={usePathname()} />;
}

export function NavRailView({
  lang,
  labels,
  themeLabels,
  helpLabels,
  installLabels,
  languages,
  pathname,
}: NavRailProps & { pathname: string | null }) {
  // Menus open towards the page content: to the right in LTR, to the left in RTL.
  const side = useDirection() === 'rtl' ? 'left' : 'right';
  const installer = useInstaller(installLabels);
  const moreButton = useRef<HTMLButtonElement>(null);

  const links = [
    { href: `/${lang}`, label: labels.explore, icon: CompassIcon },
    { href: `/${lang}/ranking`, label: labels.ranking, icon: ChartBarIcon },
  ];

  return (
    <nav
      aria-label={labels.label}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] md:inset-x-auto md:start-0 md:top-16 md:flex md:w-20 md:flex-col md:justify-between md:border-t-0 md:px-2 md:py-3 md:pb-3"
    >
      <ul role="list" className="grid grid-cols-4 gap-1 px-1 py-1 md:flex md:flex-col md:gap-2 md:p-0">
        {links.map((link) => {
          const selected = pathname === link.href;
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={selected ? 'page' : undefined}
                className={railItemClassName}
              >
                <RailItemContent icon={link.icon} label={link.label} selected={selected} />
              </Link>
            </li>
          );
        })}
        <li>
          {/* Sign in, or the account menu once the browser knows who is signed in. */}
          <AccountItem lang={lang} labels={labels} side={side} pathname={pathname} />
        </li>
        <li className="md:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger ref={moreButton} className={railItemClassName}>
              <RailItemContent icon={DotsThreeIcon} label={labels.more} />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" sideOffset={8} className="w-60">
              <LanguageMenuGroup lang={lang} label={labels.language} languages={languages} />
              <DropdownMenuSeparator />
              <ThemeMenuGroup label={labels.theme} labels={themeLabels} />
              <DropdownMenuSeparator />
              <HelpMenuGroup lang={lang} label={labels.help} labels={helpLabels} />
              {installer.method && (
                <>
                  <DropdownMenuSeparator />
                  <InstallMenuItem installer={installer} label={installLabels.menu} menuButton={moreButton} />
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      </ul>

      <ul role="list" className="hidden md:flex md:flex-col md:gap-1">
        {installer.method && (
          <li>
            <InstallRailItem installer={installer} label={installLabels.rail} />
          </li>
        )}
        <li>
          <LanguageMenu lang={lang} label={labels.language} languages={languages} side={side} />
        </li>
        <li>
          <ThemeMenu label={labels.theme} labels={themeLabels} side={side} />
        </li>
        <li>
          <HelpMenu lang={lang} label={labels.help} labels={helpLabels} side={side} />
        </li>
      </ul>
      {installer.dialog}
    </nav>
  );
}
