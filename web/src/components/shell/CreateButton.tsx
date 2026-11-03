'use client';

// Client Component: the dialog's open/closed state lives in the browser.
// Visitors are asked to sign in first (FR-OTH-01); the create flow itself
// comes later.

import { PlusIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';

export function CreateButton({ lang, labels }: { lang: Locale; labels: Messages['create'] }) {
  const [open, setOpen] = useState(false);
  // The layout (and this dialog) stays mounted across client navigations, so
  // the links close the dialog themselves.
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" className="h-10 gap-1.5 rounded-full px-4 text-sm">
          <PlusIcon aria-hidden weight="bold" className="size-4" />
          {labels.button}
        </Button>
      </DialogTrigger>
      {/* showCloseButton={false}: the built-in × has an English-only label;
          "Not now" and Escape close the dialog instead. */}
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{labels.dialogTitle}</DialogTitle>
          <DialogDescription>{labels.dialogBody}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">{labels.cancel}</Button>
          </DialogClose>
          <Button variant="outline" asChild>
            <Link href={`/${lang}/sign-up`} onClick={close}>
              {labels.signUp}
            </Link>
          </Button>
          <Button asChild>
            <Link href={`/${lang}/sign-in`} onClick={close}>
              {labels.signIn}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
