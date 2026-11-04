import type { Metadata } from 'next';

import { AuthCard } from '@/components/auth/AuthCard';
import { SignInForm } from '@/components/auth/SignInForm';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// Static: the form is a Client Component that talks to the API from the browser.

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.auth.signInTitle, robots: { index: false } };
}

export default async function Page() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);

  return (
    <AuthCard title={dict.auth.signInTitle} intro={dict.auth.signInIntro}>
      <SignInForm lang={lang} messages={dict.auth} />
    </AuthCard>
  );
}
