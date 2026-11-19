'use client';

// Client Component: every moderator action asks for a reason, which goes to the audit log (release_2.md).
// One dialog for all of them: remove, restore, dismiss, ban, unban, blocklist.

import { useId, useState, type ReactNode } from 'react';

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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Messages } from '@/i18n/dictionaries';

export const REASON_MAX = 1000;

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  destructive,
  messages: m,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  confirmLabel?: string;
  destructive?: boolean;
  messages: Messages['moderation'];
  /** Does the action; resolves to an error message, or null when it worked (the dialog then closes). */
  onConfirm: (reason: string) => Promise<string | null>;
  children?: ReactNode; // extra fields (the ban's "also remove all their content")
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false}>
        {/* Mounted only while open: each action starts with an empty reason. */}
        {open && (
          <ReasonForm
            title={title}
            body={body}
            confirmLabel={confirmLabel}
            destructive={destructive}
            messages={m}
            onConfirm={onConfirm}
            onDone={() => onOpenChange(false)}
          >
            {children}
          </ReasonForm>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReasonForm({
  title,
  body,
  confirmLabel,
  destructive,
  messages: m,
  onConfirm,
  onDone,
  children,
}: {
  title: string;
  body: string;
  confirmLabel?: string;
  destructive?: boolean;
  messages: Messages['moderation'];
  onConfirm: (reason: string) => Promise<string | null>;
  onDone: () => void;
  children?: ReactNode;
}) {
  const id = useId();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) {
      setError(m.reasonRequired);
      return;
    }
    setPending(true);
    setError(null);
    const failure = await onConfirm(reason.trim());
    setPending(false);
    if (failure) setError(failure);
    else onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{body}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-1.5">
        <Label htmlFor={id}>{m.reason}</Label>
        <Textarea
          id={id}
          dir="auto"
          value={reason}
          maxLength={REASON_MAX}
          required
          aria-invalid={error === m.reasonRequired || undefined}
          aria-describedby={`${id}-hint`}
          onChange={(event) => setReason(event.target.value)}
        />
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {m.reasonHint}
        </p>
      </div>
      {children}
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
        <Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={pending}>
          {pending ? m.working : (confirmLabel ?? m.confirm)}
        </Button>
      </DialogFooter>
    </form>
  );
}
