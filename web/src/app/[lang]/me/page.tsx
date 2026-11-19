import type { Metadata } from 'next';

import { RequireSignIn } from '@/components/auth/RequireSignIn';
import { MyStuff } from '@/components/profile/MyStuff';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// "My stuff": the signed-in user's drafts and published content. Static shell; the lists load in the browser.

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.me.title, robots: { index: false } };
}

export default async function MyStuffPage() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);
  const { me, contentType, problems, time, contentPage } = dict;
  return (
    <section className="mx-auto grid w-full max-w-3xl gap-6 py-4">
      <h1 className="text-2xl font-semibold tracking-tight">{me.title}</h1>
      <RequireSignIn lang={lang} fallback={<div aria-hidden className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <MyStuff lang={lang} messages={{ me, contentType, problems, time, contentPage }} />
      </RequireSignIn>
    </section>
  );
}
