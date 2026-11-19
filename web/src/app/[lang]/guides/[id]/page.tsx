import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { ContentPageSkeleton } from '@/components/content-page/ContentHeader';
import { GuideView } from '@/components/guide/GuideView';
import { locales } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';
import { getGuideById, getSubjectById, getUsedIn } from '@/lib/api/resources';

// A published guide's page. Same pattern as resources: the shell is prerendered, the guide streams in from the
// server cache. Drafts and removed guides are "not found" for the server (no cookies); not-found.tsx asks again
// from the browser, so their author and moderators still see them.

export async function generateStaticParams() {
  return [{ id: 'sample' }];
}

export async function generateMetadata({ params }: PageProps<'/[lang]/guides/[id]'>): Promise<Metadata> {
  const [{ id }, lang] = await Promise.all([params, getRootLocale()]);
  const guide = await getGuideById(id);
  if (!guide || guide.status !== 'PUBLISHED') notFound();

  const path = `/${lang}/guides/${id}`;
  const description = guide.description?.slice(0, 200);
  return {
    title: guide.title,
    description,
    alternates: { canonical: path, languages: Object.fromEntries(locales.map((locale) => [locale, `/${locale}/guides/${id}`])) },
    openGraph: { type: 'article', title: guide.title, description, url: path, images: guide.thumbnailUrl ? [guide.thumbnailUrl] : undefined },
    twitter: { card: guide.thumbnailUrl ? 'summary_large_image' : 'summary', title: guide.title, description },
  };
}

export default function GuidePage({ params }: PageProps<'/[lang]/guides/[id]'>) {
  return (
    <Suspense fallback={<ContentPageSkeleton />}>
      <Guide params={params} />
    </Suspense>
  );
}

async function Guide({ params }: { params: PageProps<'/[lang]/guides/[id]'>['params'] }) {
  const [{ id }, lang] = await Promise.all([params, getRootLocale()]);
  const guide = await getGuideById(id);
  if (!guide || guide.status !== 'PUBLISHED') notFound();

  const [dict, subject, usedIn] = await Promise.all([
    getDictionary(lang),
    guide.subjectId ? getSubjectById(guide.subjectId) : null,
    getUsedIn('guide', id),
  ]);
  return <GuideView guide={guide} subject={subject} usedIn={usedIn} lang={lang} dict={dict} />;
}
