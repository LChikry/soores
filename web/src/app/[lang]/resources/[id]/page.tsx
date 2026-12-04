import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { ContentPageSkeleton } from '@/components/content-page/ContentHeader';
import { ResourceView } from '@/components/resource/ResourceView';
import { locales } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';
import { getContents, getContentsPage } from '@/lib/api/contents';
import { getResourceById, getSubjectById, getUsedIn, getUserProfileById } from '@/lib/api/resources';

// A resource's page (FR-CNT-01). A removed resource answers 404 to the server (which sends no cookies), so
// not-found.tsx asks again from the browser: its contributor and moderators then see it with a banner.
// The shell (top bar, rail, skeleton) is prerendered once; the resource itself
// streams in behind <Suspense>, from the server cache when it's warm. So a click on a card shows the page at once,
// even for a resource added a second ago. The trade-off: an unknown id answers "not found" with status 200 (plus
// noindex), because the status is sent with the shell; see generateMetadata for crawlers.

// The newest resources are prerendered at build time; any other id is rendered on first request, then cached.
// A new install has none yet, and Cache Components needs at least one, hence 'sample' (as the guide and path pages).
export async function generateStaticParams() {
  const page = await getContentsPage();
  return page.items.length > 0 ? page.items.map((item) => ({ id: item.id })) : [{ id: 'sample' }];
}

// Crawlers and link-preview bots get the metadata before the body, so an unknown id gives them a real 404 here.
export async function generateMetadata({ params }: PageProps<'/[lang]/resources/[id]'>): Promise<Metadata> {
  const [{ id }, lang] = await Promise.all([params, getRootLocale()]);
  const resource = await getResourceById(id);
  if (!resource) notFound();

  const path = `/${lang}/resources/${id}`;
  return {
    title: resource.title,
    description: resource.description?.slice(0, 200),
    alternates: {
      canonical: path,
      languages: Object.fromEntries(locales.map((locale) => [locale, `/${locale}/resources/${id}`])),
    },
    openGraph: {
      type: 'article',
      title: resource.title,
      description: resource.description?.slice(0, 200),
      url: path,
      images: resource.thumbnailUrl ? [resource.thumbnailUrl] : undefined,
    },
  };
}

export default function ResourcePage({ params }: PageProps<'/[lang]/resources/[id]'>) {
  return (
    <Suspense fallback={<ContentPageSkeleton />}>
      <Resource params={params} />
    </Suspense>
  );
}

async function Resource({ params }: { params: PageProps<'/[lang]/resources/[id]'>['params'] }) {
  const [{ id }, lang] = await Promise.all([params, getRootLocale()]);
  const resource = await getResourceById(id);
  if (!resource) notFound();

  const [dict, subject, contributor, usedIn, related] = await Promise.all([
    getDictionary(lang),
    getSubjectById(resource.subjectId),
    resource.contributorId ? getUserProfileById(resource.contributorId) : null,
    getUsedIn('resource', id),
    getContents({ type: ['resource'], subjectId: resource.subjectId, sort: 'score', limit: 7 }),
  ]);
  return (
    <ResourceView
      resource={resource}
      subject={subject}
      contributor={contributor}
      usedIn={usedIn}
      related={related.items}
      lang={lang}
      dict={dict}
    />
  );
}
