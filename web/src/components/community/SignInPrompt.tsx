'use client';

// Client Component: what a visitor sees when they try to vote, comment or report (FR-OTH-01). They are sent to
// sign in and brought back to this page afterwards.

import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { signInHref } from '@/lib/auth/next-path';

export function SignInPrompt({
  lang,
  open,
  onOpenChange,
  messages: m,
}: {
  lang: Locale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  messages: Messages['community'];
}) {
  const pathname = usePathname();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* showCloseButton={false}: the built-in × has an English-only label; "Not now" and Escape close it. */}
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{m.signInTitle}</DialogTitle>
          <DialogDescription>{m.signInBody}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">{m.notNow}</Button>
          </DialogClose>
          <Button variant="outline" asChild>
            <Link href={signInHref(lang, pathname, 'sign-up')}>{m.signUp}</Link>
          </Button>
          <Button asChild>
            <Link href={signInHref(lang, pathname)}>{m.signIn}</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
