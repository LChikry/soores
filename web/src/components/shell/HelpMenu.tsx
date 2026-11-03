'use client';

// Client Component: a dropdown menu, which opens and closes in the browser.

import { QuestionIcon } from '@phosphor-icons/react';
import Link from 'next/link';

import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';

import { MenuSection, RailMenu } from './RailItem';

type HelpMenuProps = { lang: Locale; label: string; labels: Messages['help'] };

function HelpItems({ lang, labels }: Omit<HelpMenuProps, 'label'>) {
  const links = [
    { href: `/${lang}/about`, label: labels.about },
    { href: `/${lang}/contact`, label: labels.contact },
    { href: `/${lang}/terms`, label: labels.terms },
    { href: `/${lang}/privacy`, label: labels.privacy },
    { href: `/${lang}/feedback`, label: labels.feedback },
    { href: `/${lang}/copyrights`, label: labels.copyrights },
  ];

  return (
    <>
      {links.map((link) => (
        <DropdownMenuItem key={link.href} asChild>
          <Link href={link.href}>{link.label}</Link>
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      {/* Plain text, not a menu item: arrow keys skip it. dir="auto": in an
          Arabic page, "© 2026 Soores LLC" would otherwise reorder to
          "Soores LLC 2026 ©". */}
      <DropdownMenuLabel dir="auto" className="font-normal">
        {labels.copyrightLine}
      </DropdownMenuLabel>
    </>
  );
}

/** Rail entry (desktop). */
export function HelpMenu({ lang, label, labels, side }: HelpMenuProps & { side: 'left' | 'right' }) {
  return (
    <RailMenu icon={QuestionIcon} label={label} side={side} className="w-52">
      <HelpItems lang={lang} labels={labels} />
    </RailMenu>
  );
}

/** Group inside the "More" menu (phones). */
export function HelpMenuGroup({ lang, label, labels }: HelpMenuProps) {
  return (
    <MenuSection label={label}>
      <HelpItems lang={lang} labels={labels} />
    </MenuSection>
  );
}
