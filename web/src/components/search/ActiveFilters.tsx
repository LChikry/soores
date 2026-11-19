import { XIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';

import { interpolate } from '@/i18n/interpolate';

// Server Component: the active filters as chips. Each chip is a link to the same search without that value, so
// removing one needs no JavaScript and Back undoes it.

export type FilterChip = { label: string; href: string };

export function ActiveFilters({
  chips,
  clearHref,
  labels,
}: {
  chips: FilterChip[];
  clearHref: string;
  labels: { active: string; clearAll: string; remove: string };
}) {
  return (
    <nav aria-label={labels.active} className="mb-5 flex flex-wrap items-center gap-2 px-2">
      <ul role="list" className="contents">
        {chips.map((chip) => (
          <li key={chip.href}>
            <Link
              href={chip.href}
              scroll={false}
              aria-label={interpolate(labels.remove, { label: chip.label })}
              className="inline-flex items-center gap-1.5 rounded-full bg-secondary py-1 ps-3 pe-2 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span dir="auto">{chip.label}</span>
              <XIcon aria-hidden className="size-3.5" />
            </Link>
          </li>
        ))}
      </ul>
      <Link href={clearHref} scroll={false} className="rounded px-2 py-1 text-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        {labels.clearAll}
      </Link>
    </nav>
  );
}
