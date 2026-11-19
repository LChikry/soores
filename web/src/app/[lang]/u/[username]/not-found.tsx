import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

export default async function ProfileNotFound() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center">
      <p className="text-5xl font-semibold text-muted-foreground">404</p>
      <h1 className="text-2xl font-semibold">{dict.profile.notFoundTitle}</h1>
      <Button asChild variant="outline" className="mt-2 rounded-full">
        <Link href={`/${lang}`}>{dict.notFound.back}</Link>
      </Button>
    </section>
  );
}
