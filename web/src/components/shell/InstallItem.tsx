'use client';

// Client Component: whether the app can be installed is known only in the browser. Nothing is shown on the
// server or while hydrating, nor where installing isn't possible (see lib/pwa/install.ts).
//
// Chromium browsers open their own install dialog. Safari has none, so ours says where its menu command is.

import { DownloadSimpleIcon } from '@phosphor-icons/react';
import { useRef, useState, type ReactNode, type RefObject } from 'react';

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
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import type { Messages } from '@/i18n/dictionaries';
import { promptInstall, useInstallMethod, type InstallMethod } from '@/lib/pwa/install';

import { railItemClassName, RailItemContent } from './RailItem';

export type Installer = {
  method: InstallMethod;
  /** `returnFocusTo`: the button that gets focus back when the dialog closes (for a menu item, the menu's button). */
  install: (returnFocusTo?: HTMLElement | null) => void;
  dialog: ReactNode;
};

/**
 * One per rail: the desktop entry and the phones' "More" item share it. The dialog lives here rather than in the
 * menu item, because the menu (and everything in it) unmounts when it closes.
 */
export function useInstaller(labels: Messages['install']): Installer {
  const method = useInstallMethod();
  const [open, setOpen] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);

  const install = (returnFocusTo?: HTMLElement | null) => {
    if (method === 'prompt') {
      void promptInstall();
      return;
    }
    returnFocus.current = returnFocusTo ?? null;
    setOpen(true);
  };

  const dialog =
    method === 'ios' || method === 'mac-safari' ? (
      <Dialog open={open} onOpenChange={setOpen}>
        {/* showCloseButton={false}: the built-in × has an English-only label; the button and Escape close it. */}
        <DialogContent
          showCloseButton={false}
          onCloseAutoFocus={(event) => {
            if (!returnFocus.current) return;
            event.preventDefault();
            returnFocus.current.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{labels.dialogTitle}</DialogTitle>
            <DialogDescription>{labels.dialogBody}</DialogDescription>
          </DialogHeader>
          <p className="text-sm">{method === 'ios' ? labels.ios : labels.macSafari}</p>
          <DialogFooter>
            <DialogClose asChild>
              <Button>{labels.close}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    ) : null;

  return { method, install, dialog };
}

// Both entries assume NavRail renders them only when `installer.method` isn't null.

/** Rail entry (desktop). */
export function InstallRailItem({ installer, label }: { installer: Installer; label: string }) {
  return (
    <button type="button" className={railItemClassName} onClick={(event) => installer.install(event.currentTarget)}>
      <RailItemContent icon={DownloadSimpleIcon} label={label} />
    </button>
  );
}

/** Item inside the "More" menu (phones). `menuButton`: the menu's trigger, which gets focus back afterwards. */
export function InstallMenuItem({
  installer,
  label,
  menuButton,
}: {
  installer: Installer;
  label: string;
  menuButton: RefObject<HTMLElement | null>;
}) {
  return (
    <DropdownMenuItem
      // Let the menu finish closing before a dialog takes focus.
      onSelect={() => setTimeout(() => installer.install(menuButton.current), 0)}
    >
      <DownloadSimpleIcon aria-hidden />
      {label}
    </DropdownMenuItem>
  );
}
