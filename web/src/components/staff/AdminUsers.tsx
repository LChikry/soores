'use client';

// Client Component: administrators search users and promote them to moderator or back to user
// (PUT /admin/users/{id}/role); bans and unbans go through the moderation endpoints, with a reason.

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';

import { moderate } from '@/components/moderation/actions';
import { ReasonDialog } from '@/components/moderation/ReasonDialog';
import { selectClassName } from '@/components/forms/controls';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import { adminListUsers, adminSetUserRole, type AdminUser } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { useRole } from '@/lib/auth/roles';
import { formatAbsoluteDate } from '@/lib/format/date';

import type { StaffMessages } from './messages';

type Role = AdminUser['role'];
type Status = AdminUser['status'];

export function AdminUsers({ lang, messages }: { lang: Locale; messages: StaffMessages }) {
  const m = messages.staff;
  const ids = useId();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [status, setStatus] = useState<Status | ''>('');
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const users = useInfiniteQuery({
    queryKey: ['admin', 'users', q, role, status],
    queryFn: async ({ pageParam }) =>
      (
        await adminListUsers({
          query: { q: q || undefined, role: role || undefined, status: status || undefined, cursor: pageParam || undefined, limit: 25 },
          throwOnError: true,
        })
      ).data,
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = users.data?.pages.flatMap((page) => page.items ?? []) ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="grid gap-1">
          <Label htmlFor={`${ids}-q`} className="sr-only">
            {m.search}
          </Label>
          <Input id={`${ids}-q`} type="search" placeholder={m.search} value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        <select aria-label={m.anyRole} className={selectClassName} value={role} onChange={(event) => setRole(event.target.value as Role | '')}>
          <option value="">{m.anyRole}</option>
          {(['USER', 'MODERATOR', 'ADMINISTRATOR'] as const).map((r) => (
            <option key={r} value={r}>
              {m.roles[r]}
            </option>
          ))}
        </select>
        <select aria-label={m.anyStatus} className={selectClassName} value={status} onChange={(event) => setStatus(event.target.value as Status | '')}>
          <option value="">{m.anyStatus}</option>
          {(['ACTIVE', 'BANNED'] as const).map((s) => (
            <option key={s} value={s}>
              {m.statuses[s]}
            </option>
          ))}
        </select>
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {notice}
      </p>
      {users.isPending && <p className="text-muted-foreground">{m.loading}</p>}
      {users.isError && <p role="alert" className="text-destructive">{m.error}</p>}
      {users.isSuccess && items.length === 0 && <p className="py-8 text-muted-foreground">{m.noUsers}</p>}
      <ul role="list" className="grid gap-2">
        {items.map((user) => (
          <UserRow key={user.id} user={user} lang={lang} messages={messages} onChanged={(text) => {
            setNotice(text);
            void refresh();
          }} />
        ))}
      </ul>
      {users.hasNextPage && (
        <Button variant="outline" className="w-fit rounded-full" onClick={() => void users.fetchNextPage()}>
          {m.loadMore}
        </Button>
      )}
    </div>
  );
}

function UserRow({ user, lang, messages, onChanged }: { user: AdminUser; lang: Locale; messages: StaffMessages; onChanged: (notice: string | null) => void }) {
  const m = messages.staff;
  const mm = messages.moderation;
  const ids = useId();
  const { me } = useRole();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [dialog, setDialog] = useState<'ban' | 'unban' | null>(null);
  const [removeAll, setRemoveAll] = useState(false);
  const self = me?.id === user.id;
  const name = user.lastName ? `${user.firstName} ${user.lastName}` : user.firstName;

  const setRole = async (role: 'USER' | 'MODERATOR') => {
    setPending(true);
    setError(null);
    try {
      const { data, error: failure, response } = await adminSetUserRole({ path: { id: user.id }, body: { role } });
      if (data) onChanged(interpolate(m.roleChanged, { name, role: m.roles[role] }));
      else setError(problemMessage(asProblem(failure), response?.status, messages.problems));
    } catch {
      setError(messages.problems.unexpected);
    } finally {
      setPending(false);
    }
  };

  return (
    <li className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <Link href={`/${lang}/u/${user.username}`} dir="auto" className="font-medium hover:underline">
            {name}
          </Link>
          <span className="text-sm text-muted-foreground" dir="ltr">
            @{user.username}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${user.role === 'USER' ? 'bg-secondary' : 'bg-foreground text-background'}`}>{m.roles[user.role]}</span>
          {user.status === 'BANNED' && <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">{m.statuses.BANNED}</span>}
          {self && <span className="text-xs text-muted-foreground">({m.you})</span>}
        </p>
        <p className="truncate text-sm text-muted-foreground" dir="ltr">
          <span className="text-start">{user.email}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {interpolate(m.joined, { date: formatAbsoluteDate(user.createdAt, lang) })}
          {user.banReason && <> · <bdi>{user.banReason}</bdi></>}
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      {!self && user.role !== 'ADMINISTRATOR' && (
        <div className="flex flex-wrap gap-2">
          {user.role === 'USER' ? (
            <Button size="sm" variant="outline" className="rounded-full" disabled={pending || user.status === 'BANNED'} onClick={() => void setRole('MODERATOR')}>
              {m.promote}
            </Button>
          ) : (
            <Button size="sm" variant="outline" className="rounded-full" disabled={pending} onClick={() => void setRole('USER')}>
              {m.demote}
            </Button>
          )}
          {user.status === 'ACTIVE' ? (
            <Button size="sm" variant="ghost" className="rounded-full text-destructive" onClick={() => setDialog('ban')}>
              {m.ban}
            </Button>
          ) : (
            <Button size="sm" variant="ghost" className="rounded-full" onClick={() => setDialog('unban')}>
              {m.unban}
            </Button>
          )}
        </div>
      )}
      <ReasonDialog
        open={dialog === 'ban'}
        onOpenChange={(open) => !open && setDialog(null)}
        title={interpolate(mm.banTitle, { name })}
        body={mm.banBody}
        confirmLabel={m.ban}
        destructive
        messages={mm}
        onConfirm={async (reason) => {
          const failure = await moderate.ban(user.id, reason, removeAll, messages.problems);
          if (!failure) onChanged(null);
          return failure;
        }}
      >
        <div className="flex items-center gap-2">
          <Checkbox id={`${ids}-all`} checked={removeAll} onCheckedChange={(checked) => setRemoveAll(checked === true)} />
          <Label htmlFor={`${ids}-all`} className="font-normal">
            {mm.removeContent}
          </Label>
        </div>
      </ReasonDialog>
      <ReasonDialog
        open={dialog === 'unban'}
        onOpenChange={(open) => !open && setDialog(null)}
        title={interpolate(mm.unbanTitle, { name })}
        body={mm.unbanBody}
        confirmLabel={m.unban}
        messages={mm}
        onConfirm={async (reason) => {
          const failure = await moderate.unban(user.id, reason, messages.problems);
          if (!failure) onChanged(null);
          return failure;
        }}
      />
    </li>
  );
}
