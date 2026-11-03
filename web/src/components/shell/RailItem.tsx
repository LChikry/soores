import type { IconProps } from '@phosphor-icons/react';
import { cn } from 'cn';
import type { ComponentType, ReactNode } from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// Shared pieces of the navigation rail: the look of every entry (an icon
// above a visible label) and the two ways a menu is shown (its own rail entry
// on desktop, a labelled group inside "More" on phones). Only the rail's
// Client Components import this file, so it needs no 'use client' of its own.

export const railItemClassName = cn(
  'group flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5',
  'text-[11px] leading-tight text-muted-foreground outline-none transition-colors hover:text-foreground',
  'focus-visible:ring-2 focus-visible:ring-ring',
  'aria-[current=page]:font-semibold aria-[current=page]:text-foreground',
  'motion-reduce:transition-none md:text-xs',
);

export function RailItemContent({
  icon: IconComponent,
  label,
  selected = false,
}: {
  icon: ComponentType<IconProps>;
  label: string;
  selected?: boolean;
}) {
  return (
    <>
      <span
        className={cn(
          'flex h-8 w-14 items-center justify-center rounded-full transition-colors group-hover:bg-accent motion-reduce:transition-none',
          selected && 'bg-accent text-foreground',
        )}
      >
        <IconComponent aria-hidden className="size-6" weight={selected ? 'fill' : 'regular'} />
      </span>
      <span className="line-clamp-2 max-w-full text-center break-words">{label}</span>
    </>
  );
}

/** A rail entry that opens a dropdown menu (Language, Theme, Help on desktop). */
export function RailMenu({
  icon,
  label,
  side,
  className,
  children,
}: {
  icon: ComponentType<IconProps>;
  label: string;
  side: 'left' | 'right'; // Radix only takes physical sides; NavRail picks one from the direction.
  className?: string;
  children: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={railItemClassName}>
        <RailItemContent icon={icon} label={label} />
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side} align="end" sideOffset={8} className={className}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The same items as a labelled group inside the phones' "More" menu. */
export function MenuSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenuGroup aria-label={label}>
      <DropdownMenuLabel>{label}</DropdownMenuLabel>
      {children}
    </DropdownMenuGroup>
  );
}
