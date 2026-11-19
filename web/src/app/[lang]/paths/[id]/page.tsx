import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { ContentPageSkeleton } from '@/components/content-page/ContentHeader';
import { PathView } from '@/components/path/PathView';
import { locales } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';
import { getPathById, getSubjectById } from '@/lib/api/resources';

// A published path's page. Same pattern as resources: the shell is prerendered, the path streams in from the
// server cache. Drafts and removed paths are "not found" for the server (no cookies); not-found.tsx asks again
// from the browser, so their author and moderators still see them.

export async function generateStaticParams() {
  return [{ id: 'sample' }];
}

export async function generateMetadata({ params }: PageProps<'/[lang]/paths/[id]'>): Promise<Metadata> {
  const [{ id }, lang] = await Promise.all([params, getRootLocale()]);
  const path = await getPathById(id);
  if (!path || path.status !== 'PUBLISHED') notFound();

  const url = `/${lang}/paths/${id}`;
  const description = path.description?.slice(0, 200);
  return {
    title: path.title,
    description,
    alternates: { canonical: url, languages: Object.fromEntries(locales.map((locale) => [locale, `/${locale}/paths/${id}`])) },
    openGraph: { type: 'article', title: path.title, description, url, images: path.thumbnailUrl ? [path.thumbnailUrl] : undefined },
    twitter: { card: path.thumbnailUrl ? 'summary_large_image' : 'summary', title: path.title, description },
  };
}

export default function PathPage({ params }: PageProps<'/[lang]/paths/[id]'>) {
  return (
    <Suspense fallback={<ContentPageSkeleton />}>
      <Path params={params} />
    </Suspense>
  );
}

async function Path({ params }: { params: PageProps<'/[lang]/paths/[id]'>['params'] }) {
  const [{ id }, lang] = await Promise.all([params, getRootLocale()]);
  const path = await getPathById(id);
  if (!path || path.status !== 'PUBLISHED') notFound();

  const [dict, subject] = await Promise.all([getDictionary(lang), path.subjectId ? getSubjectById(path.subjectId) : null]);
  return <PathView path={path} subject={subject} lang={lang} dict={dict} />;
}
