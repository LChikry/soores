'use client';

// Client Component: administrators list, add (POST /subjects) and rename (PATCH /subjects/{id}) subjects.

import { PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createSubject, renameSubject, type SubjectResponse } from '@/lib/api/generated';
import { listSubjectsOptions, listSubjectsQueryKey } from '@/lib/api/generated/@tanstack/react-query.gen';
import { asProblem, problemMessage } from '@/lib/api/problem';

import type { StaffMessages } from './messages';

export function AdminSubjects({ messages }: { messages: StaffMessages }) {
  const m = messages.staff;
  const ids = useId();
  const queryClient = useQueryClient();
  const subjects = useQuery({ ...listSubjectsOptions(), staleTime: 0 });
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: listSubjectsQueryKey() });

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setPending(true);
    setError(null);
    try {
      const { data, error: failure, response } = await createSubject({ body: { name: name.trim() } });
      if (data) {
        setName('');
        await refresh();
      } else setError(response?.status === 409 ? m.nameTaken : problemMessage(asProblem(failure), response?.status, messages.problems));
    } catch {
      setError(messages.problems.unexpected);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="grid gap-6">
      <form onSubmit={add} className="grid gap-2">
        <Label htmlFor={`${ids}-new`}>{m.newSubject}</Label>
        <div className="flex gap-2">
          <Input id={`${ids}-new`} dir="auto" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="max-w-sm" />
          <Button type="submit" className="gap-1.5 rounded-full" disabled={pending || !name.trim()}>
            <PlusIcon aria-hidden />
            {m.add}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
      {subjects.isPending && <p className="text-muted-foreground">{m.loading}</p>}
      <ul role="list" className="grid gap-2">
        {subjects.data?.map((subject) => (
          <SubjectRow key={subject.id} subject={subject} messages={messages} onRenamed={refresh} />
        ))}
      </ul>
    </div>
  );
}

function SubjectRow({ subject, messages, onRenamed }: { subject: SubjectResponse; messages: StaffMessages; onRenamed: () => Promise<void> }) {
  const m = messages.staff;
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(subject.name);
  const [error, setError] = useState<string | null>(null);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || name.trim() === subject.name) return setEditing(false);
    try {
      const { data, error: failure, response } = await renameSubject({ path: { id: subject.id }, body: { name: name.trim() } });
      if (data) {
        setEditing(false);
        setError(null);
        await onRenamed();
      } else setError(response?.status === 409 ? m.nameTaken : problemMessage(asProblem(failure), response?.status, messages.problems));
    } catch {
      setError(messages.problems.unexpected);
    }
  };

  return (
    <li className="grid gap-1 rounded-xl border p-3">
      {editing ? (
        <form onSubmit={save} className="flex flex-wrap items-center gap-2">
          <Label htmlFor={id} className="sr-only">
            {m.subjectName}
          </Label>
          <Input id={id} dir="auto" autoFocus maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="max-w-sm" />
          <Button type="submit" size="sm" className="rounded-full">
            {m.save}
          </Button>
          <Button type="button" size="sm" variant="ghost" className="rounded-full" onClick={() => {
            setEditing(false);
            setName(subject.name);
          }}>
            {m.cancel}
          </Button>
        </form>
      ) : (
        <div className="flex items-center gap-2">
          <span dir="auto" className="flex-1 font-medium">
            {subject.name}
          </span>
          <Button size="sm" variant="ghost" className="gap-1.5 rounded-full" aria-label={`${m.rename}: ${subject.name}`} onClick={() => setEditing(true)}>
            <PencilSimpleIcon aria-hidden />
            {m.rename}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}
