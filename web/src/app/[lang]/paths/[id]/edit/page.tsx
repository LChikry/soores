import type { Metadata } from 'next';

import { RequireSignIn } from '@/components/auth/RequireSignIn';
import { BuilderPage } from '@/components/builder/BuilderPage';
import { pickBuilderMessages } from '@/components/builder/messages';
import { BuilderSkeleton } from '@/components/guide/GuideBuilder';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// The path builder. The shell is static; the builder loads the path in the browser with the author's session.

export async function generateStaticParams() {
  return [{ id: 'sample' }];
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.builder.editPath, robots: { index: false } };
}

export default async function EditPathPage() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);
  return (
    <RequireSignIn lang={lang} fallback={<BuilderSkeleton />}>
      <BuilderPage kind="path" lang={lang} messages={pickBuilderMessages(dict)} />
    </RequireSignIn>
  );
}
