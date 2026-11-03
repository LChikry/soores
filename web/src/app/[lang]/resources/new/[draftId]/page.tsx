import type { Metadata } from 'next';
import { Suspense } from 'react';

import { RequireSignIn } from '@/components/auth/RequireSignIn';
import { DraftForm, DraftFormSkeleton } from '@/components/create/DraftForm';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// Step 2 of adding a resource: complete the draft and publish. The draft belongs to the signed-in user, so the
// browser loads it (GET /api/v1/resources-drafts/{id}); the server only prerenders the shell.

// Cache Components needs one sample value to validate the route at build time.
export async function generateStaticParams() {
  return [{ draftId: 'sample' }];
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.newResource.draftTitle, robots: { index: false } };
}

export default async function DraftPage({ params }: PageProps<'/[lang]/resources/new/[draftId]'>) {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);

  return (
    <section className="mx-auto w-full max-w-2xl py-4 md:py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{dict.newResource.draftTitle}</h1>
      <p className="mt-1 mb-6 text-muted-foreground">{dict.newResource.draftIntro}</p>
      {/* The draft id is only known per request: read inside <Suspense>, so the shell above stays static. */}
      <Suspense fallback={<DraftFormSkeleton />}>
        <Draft params={params} lang={lang} dict={dict} />
      </Suspense>
    </section>
  );
}

async function Draft({
  params,
  lang,
  dict,
}: {
  params: PageProps<'/[lang]/resources/new/[draftId]'>['params'];
  lang: Awaited<ReturnType<typeof getRootLocale>>;
  dict: Awaited<ReturnType<typeof getDictionary>>;
}) {
  const { draftId } = await params;
  return (
    <RequireSignIn lang={lang} fallback={<DraftFormSkeleton />}>
      <DraftForm
        lang={lang}
        draftId={draftId}
        messages={{
          newResource: dict.newResource,
          level: dict.level,
          resourceType: dict.resourceType,
          errors: dict.auth.errors,
          purposeValues: dict.resource.purposeValues,
        }}
      />
    </RequireSignIn>
  );
}
