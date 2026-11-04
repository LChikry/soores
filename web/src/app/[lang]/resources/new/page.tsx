import type { Metadata } from 'next';

import { RequireSignIn } from '@/components/auth/RequireSignIn';
import { NewResource } from '@/components/create/NewResource';
import { DraftFormSkeleton } from '@/components/create/DraftForm';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// Step 1 of adding a resource (FR-RES-01): paste a link. Static: the form talks to the API from the browser.

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.newResource.title, robots: { index: false } };
}

export default async function NewResourcePage() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);

  return (
    <section className="mx-auto w-full max-w-2xl py-4 md:py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{dict.newResource.title}</h1>
      <p className="mt-1 mb-6 text-muted-foreground">{dict.newResource.intro}</p>
      <RequireSignIn lang={lang} fallback={<DraftFormSkeleton />}>
        <NewResource lang={lang} messages={{ newResource: dict.newResource, errors: dict.auth.errors }} />
      </RequireSignIn>
    </section>
  );
}
