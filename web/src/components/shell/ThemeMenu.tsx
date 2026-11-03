'use client';

// Client Component: the theme is browser state. next-themes keeps the choice
// in localStorage and sets the `dark` class on <html>; the server never knows
// it, which keeps every visitor's HTML identical (and cacheable).

import { MonitorIcon, MoonIcon, SunIcon, type IconProps } from '@phosphor-icons/react';
import { cn } from 'cn';
import { useTheme } from 'next-themes';

import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/ui/dropdown-menu';
import type { Messages } from '@/i18n/dictionaries';

import { MenuSection, RailMenu } from './RailItem';

type ThemeMenuProps = { label: string; labels: Messages['theme'] };

/**
 * Moon in light mode, Sun in dark mode. Chosen with CSS (the `dark:` variant)
 * rather than JavaScript, so the server HTML is already right and nothing
 * flips after hydration.
 */
function ThemeIcon({ className, ...props }: IconProps) {
  return (
    <>
      <MoonIcon {...props} className={cn(className, 'dark:hidden')} />
      <SunIcon {...props} className={cn(className, 'hidden dark:block')} />
    </>
  );
}

function ThemeItems({ labels }: Pick<ThemeMenuProps, 'labels'>) {
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
      <DropdownMenuRadioItem value="light">
        <SunIcon aria-hidden />
        {labels.light}
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="dark">
        <MoonIcon aria-hidden />
        {labels.dark}
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="system">
        <MonitorIcon aria-hidden />
        {labels.system}
      </DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  );
}

/** Rail entry (desktop). */
export function ThemeMenu({ label, labels, side }: ThemeMenuProps & { side: 'left' | 'right' }) {
  return (
    <RailMenu icon={ThemeIcon} label={label} side={side} className="w-44">
      <ThemeItems labels={labels} />
    </RailMenu>
  );
}

/** Group inside the "More" menu (phones). */
export function ThemeMenuGroup({ label, labels }: ThemeMenuProps) {
  return (
    <MenuSection label={label}>
      <ThemeItems labels={labels} />
    </MenuSection>
  );
}
