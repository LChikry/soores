import type { Metadata } from 'next';

import { RequireSignIn } from '@/components/auth/RequireSignIn';
import { NotificationsSection } from '@/components/notifications/NotificationsSection';
import { SettingsForm } from '@/components/profile/SettingsForm';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// Profile settings (PATCH /users/me) and notifications (this browser's push switch, subject subscriptions). Static
// shell; both load the signed-in user's data in the browser.

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.settings.title, robots: { index: false } };
}

export default async function SettingsPage() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);
  return (
    <section className="mx-auto grid w-full max-w-2xl gap-2 py-4">
      <h1 className="text-2xl font-semibold tracking-tight">{dict.settings.title}</h1>
      <p className="mb-4 text-muted-foreground">{dict.settings.intro}</p>
      <RequireSignIn lang={lang} fallback={<div aria-hidden className="h-96 animate-pulse rounded-2xl bg-muted" />}>
        <SettingsForm lang={lang} messages={{ settings: dict.settings, errors: dict.auth.errors, problems: dict.problems }} />
        <NotificationsSection lang={lang} messages={dict.notifications} />
      </RequireSignIn>
    </section>
  );
}
