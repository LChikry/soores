import { LinkIcon } from '@phosphor-icons/react/ssr';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { pickCommunityMessages } from '@/components/community/messages';
import { ContentFeed } from '@/components/content/ContentFeed';
import { ContentGridSkeleton } from '@/components/content/ContentGridSkeleton';
import { ContributorAvatar } from '@/components/content/ContributorAvatar';
import { pickCardMessages } from '@/components/content/messages';
import { ProfileActions } from '@/components/profile/ProfileActions';
import type { Locale } from '@/i18n/config';
import { getDictionary, type Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { getRootLocale } from '@/i18n/params';
import { getContents } from '@/lib/api/contents';
import type { ProfileResponse } from '@/lib/api/generated';
import { getProfileByUsername } from '@/lib/api/resources';
import { PAGE_SIZE } from '@/lib/api/types';
import { formatAbsoluteDate } from '@/lib/format/date';
import { formatFullNumber } from '@/lib/format/number';

// A contributor's public profile (release_2.md "Profiles"): who they are and what they published. Public and
// cacheable: the server reads it without cookies; only "Edit profile" / "Report" depend on who is looking.

const tabs = ['resources', 'guides', 'paths'] as const;
type Tab = (typeof tabs)[number];
const tabType = { resources: 'resource', guides: 'guide', paths: 'path' } as const;

export async function generateStaticParams() {
  return [{ username: 'sample' }];
}

export async function generateMetadata({ params }: PageProps<'/[lang]/u/[username]'>): Promise<Metadata> {
  const [{ username }, lang] = await Promise.all([params, getRootLocale()]);
  const profile = await getProfileByUsername(decodeURIComponent(username));
  if (!profile) notFound();
  return {
    title: `${profile.displayName} (@${profile.username})`,
    description: profile.bio,
    alternates: { canonical: `/${lang}/u/${profile.username}` },
    openGraph: { type: 'profile', title: profile.displayName, description: profile.bio, images: profile.avatarUrl ? [profile.avatarUrl] : undefined },
  };
}

export default function ProfilePage({ params, searchParams }: PageProps<'/[lang]/u/[username]'>) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <Profile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Profile({ params, searchParams }: Pick<PageProps<'/[lang]/u/[username]'>, 'params' | 'searchParams'>) {
  const [{ username }, query, lang] = await Promise.all([params, searchParams, getRootLocale()]);
  const profile = await getProfileByUsername(decodeURIComponent(username));
  if (!profile) notFound();
  const dict = await getDictionary(lang);
  const requested = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  // Default: the first kind they published.
  const tab: Tab = tabs.includes(requested as Tab)
    ? (requested as Tab)
    : (tabs.find((t) => profile.contributions[t] > 0) ?? 'resources');

  return (
    <div className="mx-auto grid max-w-[2000px] gap-8">
      <ProfileHeader profile={profile} lang={lang} dict={dict} />
      <ProfileContent profile={profile} tab={tab} lang={lang} dict={dict} />
    </div>
  );
}

function ProfileHeader({ profile, lang, dict }: { profile: ProfileResponse; lang: Locale; dict: Messages }) {
  const m = dict.profile;
  return (
    <header className="grid max-w-4xl gap-5 px-2 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-6">
      <ContributorAvatar contributor={profile} locale={lang} className="size-24 text-3xl" />
      <div className="grid min-w-0 gap-3">
        <div>
          <h1 dir="auto" className="text-3xl font-semibold tracking-tight">
            {profile.displayName}
          </h1>
          <p className="text-muted-foreground">
            <bdi>@{profile.username}</bdi> · {interpolate(m.joined, { date: formatAbsoluteDate(profile.joinedAt, lang) })}
          </p>
        </div>
        {profile.bio && (
          <p dir="auto" className="max-w-[65ch] leading-relaxed whitespace-pre-line">
            {profile.bio}
          </p>
        )}
        {profile.links.length > 0 && (
          <ul role="list" aria-label={m.links} className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {profile.links.map((link) => (
              <li key={link}>
                <a href={link} target="_blank" rel="noopener noreferrer nofollow me" dir="ltr" className="inline-flex items-center gap-1 font-medium hover:underline">
                  <LinkIcon aria-hidden className="size-4" />
                  {link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                </a>
              </li>
            ))}
          </ul>
        )}
        <div>
          <ProfileActions userId={profile.id} lang={lang} messages={pickCommunityMessages(dict)} labels={m} />
        </div>
      </div>
    </header>
  );
}

async function ProfileContent({ profile, tab, lang, dict }: { profile: ProfileResponse; tab: Tab; lang: Locale; dict: Messages }) {
  const m = dict.profile;
  const query = { contributorId: profile.id, type: [tabType[tab]], sort: 'newest' as const };
  const firstPage = await getContents({ ...query, limit: PAGE_SIZE });
  return (
    <section aria-label={m.contributions} className="grid gap-4">
      <nav aria-label={m.contributions} className="px-2">
        <ul role="list" className="flex w-fit flex-wrap gap-1 rounded-full bg-muted p-1">
          {tabs.map((t) => (
            <li key={t}>
              <Link
                href={`/${lang}/u/${profile.username}${t === 'resources' ? '' : `?tab=${t}`}`}
                scroll={false}
                aria-current={t === tab ? 'page' : undefined}
                className={`block rounded-full px-4 py-1.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  t === tab ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {m[t]} <span className="tabular-nums opacity-70">{formatFullNumber(profile.contributions[t], lang)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <ContentFeed key={tab} initialPage={firstPage} query={query} emptyMessage={m.empty} lang={lang} dict={pickCardMessages(dict)} />
    </section>
  );
}

function ProfileSkeleton() {
  return (
    <div aria-hidden className="mx-auto grid max-w-[2000px] gap-8">
      <div className="flex items-center gap-6 px-2">
        <div className="size-24 animate-pulse rounded-full bg-muted" />
        <div className="grid gap-2">
          <div className="h-8 w-56 animate-pulse rounded bg-muted" />
          <div className="h-4 w-40 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <ContentGridSkeleton />
    </div>
  );
}
