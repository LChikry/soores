'use client';

// Client Component, like SignInForm. One request creates the account and signs in (POST /api/v1/users).

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert, FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { signUp, type SignUpRequest } from '@/lib/api/generated';
import { zSignUpRequest } from '@/lib/api/generated/zod.gen';
import { asProblem } from '@/lib/api/problem';
import { useSetMe } from '@/lib/auth/session';
import { showServerFieldErrors, zodMessages } from '@/lib/forms/errors';

import { formErrorMessage } from './submit';
import { useAfterSignIn } from './useAfterSignIn';

const FIELDS = ['username', 'firstName', 'lastName', 'email', 'password'] as const;

export function SignUpForm({ lang, messages }: { lang: Locale; messages: Messages['auth'] }) {
  const setMe = useSetMe();
  const goNext = useAfterSignIn(lang);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<SignUpRequest>({
    resolver: zodResolver(zSignUpRequest, { error: zodMessages(messages.errors) }),
    defaultValues: { username: '', firstName: '', lastName: '', email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    // An empty optional field means "not given", not an empty last name.
    const body: SignUpRequest = { ...values, lastName: values.lastName?.trim() || undefined };
    try {
      const { data, error, response } = await signUp({ body });
      if (data) {
        setMe(data);
        goNext();
        return;
      }
      const problem = asProblem(error);
      const onFields = showServerFieldErrors(problem, form.setError, FIELDS, messages.errors, {
        email: messages.errors.emailTaken,
        username: messages.errors.usernameTaken,
      });
      if (!onFields) setFormError(formErrorMessage(response?.status, problem, messages));
    } catch {
      setFormError(messages.unexpected);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label={messages.firstName}
          autoComplete="given-name"
          autoFocus
          error={errors.firstName?.message}
          {...form.register('firstName')}
        />
        <FormField
          label={messages.lastName}
          optionalLabel={messages.optional}
          autoComplete="family-name"
          error={errors.lastName?.message}
          {...form.register('lastName')}
        />
      </div>
      <FormField
        label={messages.username}
        hint={messages.usernameHint}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        error={errors.username?.message}
        {...form.register('username')}
      />
      <FormField
        label={messages.email}
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...form.register('email')}
      />
      <FormField
        label={messages.password}
        type="password"
        hint={messages.passwordHint}
        autoComplete="new-password"
        error={errors.password?.message}
        {...form.register('password')}
      />
      <FormAlert>{formError}</FormAlert>
      <Button type="submit" disabled={isSubmitting} className="h-10 rounded-full">
        {isSubmitting ? messages.signingUp : messages.signUpSubmit}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {messages.haveAccount}{' '}
        <Link href={`/${lang}/sign-in`} className="font-medium text-foreground underline underline-offset-4">
          {messages.toSignIn}
        </Link>
      </p>
    </form>
  );
}
