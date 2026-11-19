'use client';

// Client Component: what a content page's not-found.tsx renders. The server reads the API without cookies (public
// pages are the same for everyone), so a removed resource, a removed guide or a draft is "not found" there. The
// browser asks again with the session: the author and moderators get the page (with a banner), everyone else the
// 404 they already had.

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { GuideView } from '@/components/guide/GuideView';
import { PathView } from '@/components/path/PathView';
import { ResourceView } from '@/components/resource/ResourceView';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { getGuide, getPath, getResource, getSubject, getUserProfile } from '@/lib/api/generated';
import { useMe } from '@/lib/auth/session';
import { useHydrated } from '@/lib/hydrated';

import { ContentPageSkeleton } from './ContentHeader';

type Kind = 'resource' | 'guide' | 'path';

async function load(kind: Kind, id: string, lang: Locale, dict: Messages): Promise<ReactNode | null> {
  const path = { id };
  if (kind === 'resource') {
    const { data: resource } = await getResource({ path });
    if (!resource) return null;
    const [subject, contributor] = await Promise.all([
      getSubject({ path: { id: resource.subjectId } }).then((r) => r.data ?? null),
      resource.contributorId ? getUserProfile({ path: { id: resource.contributorId } }).then((r) => r.data ?? null) : null,
    ]);
    return <ResourceView resource={resource} subject={subject} contributor={contributor} usedIn={[]} related={[]} lang={lang} dict={dict} />;
  }
  if (kind === 'guide') {
    const { data: guide } = await getGuide({ path });
    if (!guide) return null;
    const subject = guide.subjectId ? ((await getSubject({ path: { id: guide.subjectId } })).data ?? null) : null;
    return <GuideView guide={guide} subject={subject} usedIn={[]} lang={lang} dict={dict} />;
  }
  const { data: pathData } = await getPath({ path });
  if (!pathData) return null;
  const subject = pathData.subjectId ? ((await getSubject({ path: { id: pathData.subjectId } })).data ?? null) : null;
  return <PathView path={pathData} subject={subject} lang={lang} dict={dict} />;
}

export function PrivateContent({ kind, lang, dict }: { kind: Kind; lang: Locale; dict: Messages }) {
  const hydrated = useHydrated();
  return hydrated ? <Live kind={kind} lang={lang} dict={dict} /> : <ContentPageSkeleton />;
}

function Live({ kind, lang, dict }: { kind: Kind; lang: Locale; dict: Messages }) {
  const id = usePathname().split('/').filter(Boolean)[2] ?? '';
  const { me } = useMe();
  const page = useQuery({
    queryKey: ['private-content', kind, id, me?.id],
    queryFn: () => load(kind, id, lang, dict),
    enabled: !!me,
    staleTime: 0,
  });

  if (me === undefined || (me && page.isPending)) return <ContentPageSkeleton />;
  if (me && page.data) return page.data;
  return <NotFound lang={lang} dict={dict} />;
}

function NotFound({ lang, dict }: { lang: Locale; dict: Messages }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center">
      <p className="text-5xl font-semibold text-muted-foreground">404</p>
      <h1 className="text-2xl font-semibold">{dict.contentPage.notFoundTitle}</h1>
      <p className="text-muted-foreground">{dict.contentPage.notFoundBody}</p>
      <Button asChild variant="outline" className="mt-2 rounded-full">
        <Link href={`/${lang}`}>{dict.notFound.back}</Link>
      </Button>
    </section>
  );
}
