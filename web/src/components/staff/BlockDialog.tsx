'use client';

// Client Component: add a link or a whole website to the blocklist (POST /moderation/blocklist). New drafts for it
// are refused and matching resources are removed, so it asks for a reason like every moderator action.

import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { blockUrlOrHost, type BlockRequest } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';

import type { StaffMessages } from './messages';

export function BlockDialog({
  initial,
  messages,
  onClose,
  onDone,
}: {
  initial: { kind: BlockRequest['kind']; value: string; host?: string };
  messages: StaffMessages;
  onClose: () => void;
  onDone: () => void;
}) {
  const m = messages.staff;
  const id = useId();
  const [kind, setKind] = useState(initial.kind);
  const [value, setValue] = useState(initial.value);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const choose = (next: BlockRequest['kind']) => {
    setKind(next);
    // From a resource: switching to "the whole website" fills in its host.
    if (initial.host) setValue(next === 'HOST' ? initial.host : initial.value);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!value.trim()) return setError(m.valueHint);
    if (!reason.trim()) return setError(messages.moderation.reasonRequired);
    setPending(true);
    setError(null);
    try {
      const { error: failure, response } = await blockUrlOrHost({ body: { kind, value: value.trim(), reason: reason.trim() } });
      if (response?.ok) {
        onDone();
        onClose();
      } else {
        const problem = asProblem(failure);
        setError(problem.status === 400 || response?.status === 400 ? (problem.detail ?? m.valueHint) : problemMessage(problem, response?.status, messages.problems));
      }
    } catch {
      setError(messages.problems.unexpected);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false}>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{m.blockTitle}</DialogTitle>
            <DialogDescription>{m.blockBody}</DialogDescription>
          </DialogHeader>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">{m.blockKind}</legend>
            {(['URL', 'HOST'] as const).map((option) => (
              <label key={option} className="flex items-center gap-2 text-sm">
                <input type="radio" name={`${id}-kind`} className="size-4 accent-primary" checked={kind === option} onChange={() => choose(option)} />
                {option === 'URL' ? m.blockUrl : m.blockHost}
              </label>
            ))}
          </fieldset>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-value`}>{m.value}</Label>
            <Input id={`${id}-value`} dir="ltr" value={value} onChange={(event) => setValue(event.target.value)} aria-describedby={`${id}-hint`} />
            <p id={`${id}-hint`} className="text-xs text-muted-foreground">
              {m.valueHint}
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-reason`}>{messages.moderation.reason}</Label>
            <Textarea id={`${id}-reason`} dir="auto" maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />
            <p className="text-xs text-muted-foreground">{messages.moderation.reasonHint}</p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                {m.cancel}
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? messages.moderation.working : m.add}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
