import { HourglassMediumIcon } from '@phosphor-icons/react/ssr';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocale } from '@/i18n/params';

/** Placeholder for every route the shell links to that isn't built yet. */
export async function ComingSoon({ lang }: { lang: Locale }) {
  const dict = await getDictionary(lang);

  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center">
      <HourglassMediumIcon aria-hidden className="size-12 text-muted-foreground" />
      <h1 className="text-2xl font-semibold">{dict.comingSoon.title}</h1>
      <p className="text-muted-foreground">{dict.comingSoon.body}</p>
      <Button asChild variant="outline" className="mt-2 rounded-full">
        <Link href={`/${lang}`}>{dict.comingSoon.back}</Link>
      </Button>
    </section>
  );
}

/** Shared `generateMetadata` for placeholder pages: titled, and kept out of search engines. */
export async function comingSoonMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const dict = await getDictionary(await getLocale(params));
  return { title: dict.comingSoon.title, robots: { index: false } };
}
