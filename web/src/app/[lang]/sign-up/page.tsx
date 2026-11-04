import type { Metadata } from 'next';

import { AuthCard } from '@/components/auth/AuthCard';
import { SignUpForm } from '@/components/auth/SignUpForm';
import { getDictionary } from '@/i18n/dictionaries';
import { getRootLocale } from '@/i18n/params';

// Static: the form is a Client Component that talks to the API from the browser.

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary(await getRootLocale());
  return { title: dict.auth.signUpTitle, robots: { index: false } };
}

export default async function Page() {
  const lang = await getRootLocale();
  const dict = await getDictionary(lang);

  return (
    <AuthCard title={dict.auth.signUpTitle} intro={dict.auth.signUpIntro}>
      <SignUpForm lang={lang} messages={dict.auth} />
    </AuthCard>
  );
}
