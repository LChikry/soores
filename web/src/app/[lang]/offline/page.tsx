import { WifiSlashIcon } from '@phosphor-icons/react/ssr';
import type { Metadata } from 'next';

import { RetryButton } from '@/components/common/RetryButton';
import { getDictionary } from '@/i18n/dictionaries';
import { getLocale, getRootLocale } from '@/i18n/params';

// Shown by the service worker (public/sw.js) in place of any page that can't load because the network is down.
// The worker downloads it, with its styles and scripts, when it installs. The address bar keeps the URL that
// failed, so "Try again" reloads that page, not this one.

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.offline.title, robots: { index: false } };
}

export default async function OfflinePage({ params }: PageProps<'/[lang]/offline'>) {
  const dict = await getDictionary(await getLocale(params));

  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center">
      <WifiSlashIcon aria-hidden className="size-12 text-muted-foreground" />
      <h1 className="text-2xl font-semibold">{dict.offline.title}</h1>
      <p className="text-muted-foreground">{dict.offline.body}</p>
      <RetryButton label={dict.offline.retry} />
    </section>
  );
}
