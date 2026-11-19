import type { Metadata } from 'next';

import { RequireSignIn } from '@/components/auth/RequireSignIn';
import { CreateDraft } from '@/components/builder/CreateDraft';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// Starts a new guide: creates its server-side draft, then opens the builder. Static shell.

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.builder.newGuide, robots: { index: false } };
}

export default async function NewGuidePage() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);
  return (
    <RequireSignIn lang={lang} fallback={<p className="py-24 text-center text-muted-foreground">{dict.builder.creating}</p>}>
      <CreateDraft kind="guide" lang={lang} messages={dict.builder} />
    </RequireSignIn>
  );
}
