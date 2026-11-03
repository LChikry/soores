'use client';

// Client Component: the form posts to the API from the browser (through the /api rewrite), so the session cookie
// Spring sets lands in the browser directly. Next.js never sees the password.

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert, FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { signIn, type SignInRequest } from '@/lib/api/generated';
import { zSignInRequest } from '@/lib/api/generated/zod.gen';
import { asProblem } from '@/lib/api/problem';
import { useSetMe } from '@/lib/auth/session';
import { zodMessages } from '@/lib/forms/errors';

import { formErrorMessage } from './submit';
import { useAfterSignIn } from './useAfterSignIn';

export function SignInForm({ lang, messages }: { lang: Locale; messages: Messages['auth'] }) {
  const setMe = useSetMe();
  const goNext = useAfterSignIn(lang);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<SignInRequest>({
    resolver: zodResolver(zSignInRequest, { error: zodMessages(messages.errors) }),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (body) => {
    setFormError(null);
    try {
      const { data, error, response } = await signIn({ body });
      if (data) {
        setMe(data);
        goNext();
        return;
      }
      setFormError(formErrorMessage(response?.status, asProblem(error), messages));
    } catch {
      setFormError(messages.unexpected); // offline, or the server is down
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormField
        label={messages.email}
        type="email"
        autoComplete="email"
        autoFocus
        error={errors.email?.message}
        {...form.register('email')}
      />
      <FormField
        label={messages.password}
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...form.register('password')}
      />
      <FormAlert>{formError}</FormAlert>
      <Button type="submit" disabled={isSubmitting} className="h-10 rounded-full">
        {isSubmitting ? messages.signingIn : messages.signInSubmit}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {messages.noAccount}{' '}
        <Link href={`/${lang}/sign-up`} className="font-medium text-foreground underline underline-offset-4">
          {messages.toSignUp}
        </Link>
      </p>
    </form>
  );
}
