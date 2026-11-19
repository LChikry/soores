'use client';

import Link from 'next/link';

import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { useRole } from '@/lib/auth/roles';

// The tabs between the moderation pages and, for administrators, the admin pages. A Client Component because the
// staff pages are static shells: who is looking is only known in the browser. Until then (and for moderators) the
// admin tabs stay hidden; the tab of the page being shown always stays, so the bar never loses its current page.

export type StaffPage = 'queue' | 'blocklist' | 'audit' | 'users' | 'subjects';

const ADMIN_PAGES: ReadonlySet<StaffPage> = new Set(['users', 'subjects']);

export function StaffNav({ lang, current, labels }: { lang: Locale; current: StaffPage; labels: Messages['staff'] }) {
  const { isAdmin } = useRole();
  const pages = (
    [
      ['queue', `/${lang}/moderation`],
      ['blocklist', `/${lang}/moderation/blocklist`],
      ['audit', `/${lang}/moderation/audit`],
      ['users', `/${lang}/admin/users`],
      ['subjects', `/${lang}/admin/subjects`],
    ] satisfies [StaffPage, string][]
  ).filter(([page]) => isAdmin || page === current || !ADMIN_PAGES.has(page));
  return (
    <nav aria-label={labels.nav} className="-mx-1 overflow-x-auto px-1">
      <ul role="list" className="flex w-fit gap-1 rounded-full bg-muted p-1">
        {pages.map(([page, href]) => (
          <li key={page}>
            <Link
              href={href}
              aria-current={page === current ? 'page' : undefined}
              className={`block rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                page === current ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {labels[page]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function StaffHeader({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="grid gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="max-w-[70ch] text-muted-foreground">{intro}</p>
    </div>
  );
}
