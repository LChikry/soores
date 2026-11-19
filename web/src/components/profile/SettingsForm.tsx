'use client';

// Client Component: edit your profile (PATCH /users/me). The rules come from the generated schema (the server's
// annotations); the server checks them again and answers 409 for a username someone else has.

import { PlusIcon, XIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { useId, useState } from 'react';

import { ContributorAvatar } from '@/components/content/ContributorAvatar';
import { FormAlert } from '@/components/forms/FormField';
import { textareaClassName } from '@/components/forms/controls';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { updateCurrentUser, type UserResponse } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { useMe, useSetMe } from '@/lib/auth/session';

const USERNAME = /^[A-Za-z0-9_.-]{3,30}$/;
const HTTPS = /^https:\/\/\S+$/;
const MAX_LINKS = 5;

export type SettingsMessages = { settings: Messages['settings']; errors: Messages['auth']['errors']; problems: Messages['problems'] };

export function SettingsForm({ lang, messages }: { lang: Locale; messages: SettingsMessages }) {
  const { me } = useMe();
  // RequireSignIn renders this only once `me` is known.
  return me ? <Form key={me.id} me={me} lang={lang} messages={messages} /> : null;
}

function Form({ me, lang, messages }: { me: UserResponse; lang: Locale; messages: SettingsMessages }) {
  const m = messages.settings;
  const e = messages.errors;
  const ids = useId();
  const setMe = useSetMe();
  const [values, setValues] = useState({
    firstName: me.firstName,
    lastName: me.lastName ?? '',
    username: me.username,
    bio: me.bio ?? '',
    avatarUrl: me.avatarUrl ?? '',
    links: me.links.length ? me.links : [''],
  });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const set = (key: 'firstName' | 'lastName' | 'username' | 'bio' | 'avatarUrl') => (event: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [key]: event.target.value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setSaved(false);
  };
  const displayName = values.lastName.trim() ? `${values.firstName.trim()} ${values.lastName.trim().charAt(0)}.` : values.firstName.trim();

  const validate = () => {
    const found: Record<string, string> = {};
    if (!values.firstName.trim()) found.firstName = e.required;
    if (!USERNAME.test(values.username.trim())) found.username = e.pattern;
    if (values.bio.length > 300) found.bio = interpolate(e.tooLong, { max: 300 });
    if (values.avatarUrl.trim() && !HTTPS.test(values.avatarUrl.trim())) found.avatarUrl = m.invalidUrl;
    values.links.forEach((link, i) => {
      if (link.trim() && !HTTPS.test(link.trim())) found[`links[${i}]`] = m.invalidUrl;
    });
    return found;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSaved(false);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    setPending(true);
    try {
      const { data, error, response } = await updateCurrentUser({
        body: {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          username: values.username.trim(),
          bio: values.bio.trim(),
          avatarUrl: values.avatarUrl.trim(),
          links: values.links.map((link) => link.trim()).filter(Boolean),
        },
      });
      if (data) {
        setMe(data);
        setSaved(true);
        return;
      }
      const problem = asProblem(error);
      if (response?.status === 409) setErrors({ username: m.usernameTaken });
      else if (problem.errors) setErrors(Object.fromEntries(Object.keys(problem.errors).map((field) => [field, e.invalid])));
      else setFormError(problemMessage(problem, response?.status, messages.problems));
    } catch {
      setFormError(messages.problems.unexpected);
    } finally {
      setPending(false);
    }
  };

  const field = (key: 'firstName' | 'lastName' | 'username' | 'avatarUrl', label: string, hint?: string, extra?: object) => {
    const id = `${ids}-${key}`;
    const describedBy = [hint && `${id}-hint`, errors[key] && `${id}-error`].filter(Boolean).join(' ') || undefined;
    return (
      <div className="grid gap-1.5">
        <Label htmlFor={id}>{label}</Label>
        <Input id={id} value={values[key]} onChange={set(key)} aria-invalid={errors[key] ? true : undefined} aria-describedby={describedBy} {...extra} />
        {hint && (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )}
        {errors[key] && (
          <p id={`${id}-error`} className="text-sm text-destructive">
            {errors[key]}
          </p>
        )}
      </div>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {field('firstName', m.firstName, undefined, { dir: 'auto', autoComplete: 'given-name', maxLength: 100 })}
        {field('lastName', m.lastName, undefined, { dir: 'auto', autoComplete: 'family-name', maxLength: 100 })}
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">{interpolate(m.displayNameHint, { name: displayName })}</p>
      {field('username', m.username, interpolate(m.usernameHint, { username: values.username.trim() || '…' }), { dir: 'ltr', autoComplete: 'username', maxLength: 30 })}

      <div className="grid gap-1.5">
        <Label htmlFor={`${ids}-bio`}>{m.bio}</Label>
        <textarea
          id={`${ids}-bio`}
          dir="auto"
          maxLength={300}
          className={textareaClassName}
          value={values.bio}
          aria-describedby={`${ids}-bio-hint`}
          onChange={set('bio')}
        />
        <p id={`${ids}-bio-hint`} className="text-xs text-muted-foreground">
          {m.bioHint} ({300 - values.bio.length})
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        {field('avatarUrl', m.avatarUrl, m.avatarHint, { dir: 'ltr', type: 'url', inputMode: 'url' })}
        <div className="grid justify-items-center gap-1 text-xs text-muted-foreground">
          <ContributorAvatar
            key={values.avatarUrl}
            contributor={{ id: me.id, displayName, avatarUrl: HTTPS.test(values.avatarUrl.trim()) ? values.avatarUrl.trim() : undefined }}
            locale={lang}
            className="size-16 text-xl"
          />
          {m.avatarPreview}
        </div>
      </div>

      <fieldset className="grid min-w-0 gap-2">
        <legend className="text-sm font-medium">{m.links}</legend>
        <p className="text-xs text-muted-foreground">{m.linksHint}</p>
        {values.links.map((link, i) => {
          const error = errors[`links[${i}]`];
          return (
            <div key={i} className="grid gap-1">
              <div className="flex gap-2">
                <Input
                  dir="ltr"
                  type="url"
                  inputMode="url"
                  placeholder="https://…"
                  aria-label={interpolate(m.link, { number: i + 1 })}
                  aria-invalid={error ? true : undefined}
                  value={link}
                  onChange={(event) => setValues((v) => ({ ...v, links: v.links.map((l, j) => (j === i ? event.target.value : l)) }))}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={interpolate(m.removeLink, { number: i + 1 })}
                  onClick={() => setValues((v) => ({ ...v, links: v.links.filter((_, j) => j !== i) }))}
                >
                  <XIcon aria-hidden />
                </Button>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
          );
        })}
        {values.links.length < MAX_LINKS && (
          <Button type="button" variant="outline" size="sm" className="w-fit gap-1.5 rounded-full" onClick={() => setValues((v) => ({ ...v, links: [...v.links, ''] }))}>
            <PlusIcon aria-hidden />
            {m.addLink}
          </Button>
        )}
      </fieldset>

      <FormAlert>{formError}</FormAlert>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending} className="h-10 rounded-full px-6">
          {pending ? m.saving : m.save}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {saved && (
            <>
              {m.saved}{' '}
              <Link href={`/${lang}/u/${values.username.trim()}`} className="font-medium text-foreground underline underline-offset-4">
                {m.viewProfile}
              </Link>
            </>
          )}
        </p>
      </div>
    </form>
  );
}
