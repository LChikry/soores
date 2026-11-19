'use client';

// Client Component: what Create offers depends on who is signed in, which only
// the browser knows. Visitors are asked to sign in first (FR-OTH-01) and come
// back to the creation page afterwards; signed-in users pick what to add.

import { BookOpenTextIcon, LinkSimpleIcon, PathIcon, PlusIcon } from '@phosphor-icons/react';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { signInHref } from '@/lib/auth/next-path';
import { useMe } from '@/lib/auth/session';
import { useHydrated } from '@/lib/hydrated';

type CreateButtonProps = { lang: Locale; labels: Messages['create'] };

// Where "Resource" leads. Visitors are sent back there after signing in.
const newResourcePath = (lang: Locale) => `/${lang}/resources/new`;

function TriggerButton({ labels, ...props }: { labels: Messages['create'] } & React.ComponentProps<typeof Button>) {
  return (
    <Button variant="secondary" className="h-10 gap-1.5 rounded-full px-4 text-sm" {...props}>
      <PlusIcon aria-hidden weight="bold" className="size-4" />
      {labels.button}
    </Button>
  );
}

export function CreateButton(props: CreateButtonProps) {
  return useHydrated() ? <LiveCreateButton {...props} /> : <SignInDialog {...props} />;
}

function LiveCreateButton(props: CreateButtonProps) {
  const { me } = useMe();
  return me ? <CreateMenu {...props} /> : <SignInDialog {...props} />;
}

function CreateMenu({ lang, labels }: CreateButtonProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <TriggerButton labels={labels} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{labels.menuLabel}</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link href={newResourcePath(lang)} className="flex items-start gap-2">
            <LinkSimpleIcon aria-hidden className="mt-0.5" />
            <span>
              <span className="block font-medium">{labels.resource}</span>
              <span className="block text-xs text-muted-foreground">{labels.resourceHint}</span>
            </span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/${lang}/guides/new`} className="flex items-start gap-2">
            <BookOpenTextIcon aria-hidden className="mt-0.5" />
            <span>
              <span className="block font-medium">{labels.guide}</span>
              <span className="block text-xs text-muted-foreground">{labels.guideHint}</span>
            </span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/${lang}/paths/new`} className="flex items-start gap-2">
            <PathIcon aria-hidden className="mt-0.5" />
            <span>
              <span className="block font-medium">{labels.path}</span>
              <span className="block text-xs text-muted-foreground">{labels.pathHint}</span>
            </span>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SignInDialog({ lang, labels }: CreateButtonProps) {
  const [open, setOpen] = useState(false);
  // The layout (and this dialog) stays mounted across client navigations, so
  // the links close the dialog themselves.
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <TriggerButton labels={labels} />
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
            <Link href={signInHref(lang, newResourcePath(lang), 'sign-up')} onClick={close}>
              {labels.signUp}
            </Link>
          </Button>
          <Button asChild>
            <Link href={signInHref(lang, newResourcePath(lang))} onClick={close}>
              {labels.signIn}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
