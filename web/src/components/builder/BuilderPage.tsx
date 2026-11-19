'use client';

// Client Component: reads the guide or path id from the URL, so the route's server part stays a static shell.

import { useParams } from 'next/navigation';

import { GuideBuilder } from '@/components/guide/GuideBuilder';
import { PathBuilder } from '@/components/path/PathBuilder';
import type { Locale } from '@/i18n/config';

import type { BuilderMessages } from './messages';

export function BuilderPage({ kind, lang, messages }: { kind: 'guide' | 'path'; lang: Locale; messages: BuilderMessages }) {
  const { id } = useParams<{ id: string }>();
  return kind === 'guide' ? <GuideBuilder id={id} lang={lang} messages={messages} /> : <PathBuilder id={id} lang={lang} messages={messages} />;
}
