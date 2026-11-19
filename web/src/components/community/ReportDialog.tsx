'use client';

// Client Component: report a resource, guide, path, comment or user to moderators (POST /reports). The reasons
// depend on what is reported (release_2.md "Reports and moderation"). Visitors are asked to sign in first.

import { FlagIcon } from '@phosphor-icons/react';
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import type { Locale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import { createReport, type ReportRequest } from '@/lib/api/generated';
import { asProblem, problemMessage } from '@/lib/api/problem';
import { useRole } from '@/lib/auth/roles';

import type { CommunityMessages } from './messages';
import { SignInPrompt } from './SignInPrompt';

export type ReportTarget = ReportRequest['targetType'];
type Reason = ReportRequest['reason'];

export const reportReasons: Record<ReportTarget, Reason[]> = {
  RESOURCE: ['INAPPROPRIATE_CONTENT', 'NO_LONGER_FREE', 'MISLEADING_OR_INCORRECT', 'MALICIOUS_OR_PHISHING_LINK', 'BROKEN_LINK'],
  GUIDE: ['INAPPROPRIATE_CONTENT', 'MISLEADING_OR_INCORRECT'],
  PATH: ['INAPPROPRIATE_CONTENT', 'MISLEADING_OR_INCORRECT'],
  COMMENT: ['INAPPROPRIATE_LANGUAGE', 'BOT_OR_INHUMAN'],
  USER: [
    'BOT_OR_INHUMAN',
    'MALICIOUS_ACTOR',
    'LOW_QUALITY_CONTRIBUTIONS',
    'INAPPROPRIATE_BEHAVIOR',
    'MISLEADING_OR_MALICIOUS_CONTRIBUTIONS',
  ],
};

const DETAILS_MAX = 1000;

/** A Report button (or `trigger`) that opens the dialog. */
export function ReportButton({
  targetType,
  targetId,
  lang,
  messages,
  trigger,
}: {
  targetType: ReportTarget;
  targetId: string;
  lang: Locale;
  messages: CommunityMessages;
  trigger?: (open: () => void) => ReactNode; // a custom control, e.g. a menu item
}) {
  const { me } = useRole();
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const start = () => (me ? setOpen(true) : setPrompt(true));

  return (
    <>
      {trigger ? (
        trigger(start)
      ) : (
        <Button variant="ghost" className="h-10 gap-2 rounded-full" onClick={start}>
          <FlagIcon aria-hidden />
          {messages.community.report}
        </Button>
      )}
      {/* Mounted only while open, so each report starts from a blank form. */}
      {open && <ReportDialog targetType={targetType} targetId={targetId} messages={messages} onClose={() => setOpen(false)} />}
      <SignInPrompt lang={lang} open={prompt} onOpenChange={setPrompt} messages={messages.community} />
    </>
  );
}

export function ReportDialog({
  targetType,
  targetId,
  messages,
  onClose,
}: {
  targetType: ReportTarget;
  targetId: string;
  messages: CommunityMessages;
  onClose: () => void;
}) {
  const m = messages.community;
  const ids = useId();
  const [reason, setReason] = useState<Reason | ''>('');
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason) {
      setError(m.chooseReason);
      return;
    }
    setState('sending');
    setError(null);
    try {
      const { error: failure, response } = await createReport({
        body: { targetType, targetId, reason, details: details.trim() || undefined },
      });
      const problem = asProblem(failure);
      if (response?.ok) {
        setDone(m.reportThanks);
        setState('sent');
      } else if (problem.code === 'already_reported') {
        setDone(messages.problems.already_reported);
        setState('sent');
      } else {
        setError(problemMessage(problem, response?.status, messages.problems));
        setState('idle');
      }
    } catch {
      setError(messages.problems.unexpected);
      setState('idle');
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{interpolate(m.reportTitle, { target: m.targets[targetType] })}</DialogTitle>
          <DialogDescription>{state === 'sent' ? done : m.reportIntro}</DialogDescription>
        </DialogHeader>
        {state === 'sent' ? (
          <DialogFooter>
            <DialogClose asChild>
              <Button>{m.close}</Button>
            </DialogClose>
          </DialogFooter>
        ) : (
          <form onSubmit={submit} noValidate className="grid gap-5">
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">{m.reportReason}</legend>
              <RadioGroup value={reason} onValueChange={(value) => setReason(value as Reason)} aria-invalid={error === m.chooseReason || undefined}>
                {reportReasons[targetType].map((value) => (
                  <div key={value} className="flex items-center gap-2">
                    <RadioGroupItem id={`${ids}-${value}`} value={value} />
                    <Label htmlFor={`${ids}-${value}`} className="font-normal">
                      {m.reasons[value]}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </fieldset>
            <div className="grid gap-1.5">
              <Label htmlFor={`${ids}-details`}>{m.reportDetails}</Label>
              <Textarea
                id={`${ids}-details`}
                dir="auto"
                value={details}
                maxLength={DETAILS_MAX}
                aria-describedby={`${ids}-hint`}
                onChange={(event) => setDetails(event.target.value)}
              />
              <p id={`${ids}-hint`} className="text-xs text-muted-foreground">
                {m.reportDetailsHint}
              </p>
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
              <Button type="submit" disabled={state === 'sending'}>
                {state === 'sending' ? m.reportSending : m.reportSubmit}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
